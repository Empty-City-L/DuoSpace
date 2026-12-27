const PRESETS = ['rose', 'lilac', 'ocean', 'peach', 'moon'];

Component({
  data: {
    preset: 'rose'
  },

  lifetimes: {
    attached() {
      this.refreshPreset();
    }
  },

  pageLifetimes: {
    show() {
      this.refreshPreset();
    }
  },

  methods: {
    refreshPreset() {
      let preset = '';
      try {
        preset = wx.getStorageSync('cs_bg_preset');
      } catch (error) {
        preset = '';
      }
      if (!PRESETS.includes(preset)) preset = 'rose';
      if (preset !== this.data.preset) this.setData({ preset });
    },

    setPreset(preset) {
      if (!PRESETS.includes(preset)) return;
      try {
        wx.setStorageSync('cs_bg_preset', preset);
      } catch (error) {
        /* ignore */
      }
      this.setData({ preset });
    }
  }
});
