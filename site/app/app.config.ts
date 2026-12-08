export default defineAppConfig({
  ui: {
    colors: {
      primary: 'indigo',
      neutral: 'stone',
    },
    // Section titles on the home page are full sentences, especially in Japanese; keep them readable.
    pageSection: {
      slots: {
        title: 'text-2xl sm:text-3xl lg:text-4xl',
      },
    },
  },
})
