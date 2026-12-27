package icu.emptycity.couple.ui.components

import android.content.Context
import android.media.MediaMetadataRetriever
import android.media.MediaPlayer
import android.media.MediaRecorder
import java.io.File

class VoiceRecorder(private val context: Context) {
    private var recorder: MediaRecorder? = null
    private var output: File? = null

    fun start(): File? {
        cancel()
        val file = File(context.cacheDir, "voice-${System.currentTimeMillis()}.m4a")
        return runCatching {
            val rec = MediaRecorder(context)
            rec.setAudioSource(MediaRecorder.AudioSource.MIC)
            rec.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            rec.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            rec.setAudioEncodingBitRate(64_000)
            rec.setAudioSamplingRate(44_100)
            rec.setOutputFile(file.absolutePath)
            rec.prepare()
            rec.start()
            recorder = rec
            output = file
            file
        }.getOrElse {
            runCatching { recorder?.release() }
            recorder = null
            file.delete()
            null
        }
    }

    fun stop(): Pair<File, Int>? {
        val rec = recorder ?: return null
        val file = output
        recorder = null
        output = null
        val stopped = runCatching { rec.stop() }.isSuccess
        runCatching { rec.release() }
        if (!stopped || file == null || !file.exists() || file.length() == 0L) {
            file?.delete()
            return null
        }
        return file to durationOf(file)
    }

    fun cancel() {
        val rec = recorder
        recorder = null
        if (rec != null) {
            runCatching { rec.stop() }
            runCatching { rec.release() }
        }
        output?.delete()
        output = null
    }

    private fun durationOf(file: File): Int {
        val retriever = MediaMetadataRetriever()
        return try {
            retriever.setDataSource(file.absolutePath)
            retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toIntOrNull() ?: 0
        } catch (_: Exception) {
            0
        } finally {
            runCatching { retriever.release() }
        }
    }
}

class VoicePlayer(private val onPlayingChanged: (String?) -> Unit) {
    private var player: MediaPlayer? = null
    private var currentKey: String? = null

    fun toggle(key: String, source: String) {
        if (currentKey == key && player != null) {
            stop()
            return
        }
        stop()
        val mp = MediaPlayer()
        player = mp
        currentKey = key
        mp.setOnPreparedListener {
            it.start()
            onPlayingChanged(key)
        }
        mp.setOnCompletionListener { stop() }
        mp.setOnErrorListener { _, _, _ ->
            stop()
            true
        }
        runCatching {
            mp.setDataSource(source)
            mp.prepareAsync()
        }.onFailure { stop() }
    }

    fun stop() {
        val mp = player
        player = null
        currentKey = null
        mp?.let {
            runCatching { if (it.isPlaying) it.stop() }
            runCatching { it.release() }
        }
        onPlayingChanged(null)
    }

    fun release() {
        player?.let { runCatching { it.release() } }
        player = null
        currentKey = null
    }
}

fun formatVoiceDuration(ms: Int): String {
    val seconds = (ms / 1000).coerceAtLeast(0)
    return "%d:%02d".format(seconds / 60, seconds % 60)
}
