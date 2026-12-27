package icu.emptycity.couple

import android.app.Application
import coil.ImageLoader
import coil.ImageLoaderFactory
import coil.annotation.ExperimentalCoilApi
import icu.emptycity.couple.data.CoupleApi
import icu.emptycity.couple.data.ThemeStore

class CoupleSpaceApplication : Application(), ImageLoaderFactory {
    lateinit var api: CoupleApi
        private set
    lateinit var themeStore: ThemeStore
        private set

    private val imageLoader: ImageLoader by lazy {
        ImageLoader.Builder(this)
            .okHttpClient(api.httpClient)
            .crossfade(true)
            .build()
    }

    override fun onCreate() {
        super.onCreate()
        api = CoupleApi(this)
        themeStore = ThemeStore(this)
    }

    override fun newImageLoader(): ImageLoader = imageLoader

    @OptIn(ExperimentalCoilApi::class)
    fun clearImageCache() {
        imageLoader.memoryCache?.clear()
        runCatching { imageLoader.diskCache?.clear() }
    }
}
