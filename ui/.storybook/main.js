// Storybook 7.6 (the last major with Vue 2 support) on Vite 5; every @storybook/* package is pinned to 7.6.24.
/** @type { import('@storybook/vue-vite').StorybookConfig } */
const config = {
    stories: ['../src/**/*.stories.js'],
    addons: ['@storybook/addon-essentials', '@storybook/addon-a11y', '@storybook/addon-interactions'],
    framework: {
        name: '@storybook/vue-vite',
        options: {},
    },
    // The bundled Archivo is served at /fonts and linked from preview-head.html: no font request leaves the box.
    staticDirs: [{ from: '../src/design/fonts', to: '/fonts' }],
    core: {
        disableTelemetry: true,
        disableWhatsNewNotifications: true,
    },
    docs: {
        autodocs: false,
    },
};

export default config;
