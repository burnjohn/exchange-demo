// Spec AC-6: WHERE the user prefers reduced motion, stories render without animation.
// After the normal render the runner switches the page to `prefers-reduced-motion: reduce`, remounts the story
// (its play function runs again) and asserts that no CSS animation or transition is running.
const RENDER_TIMEOUT_MS = 15000;

async function remount(page, storyId) {
    await page.evaluate(
        ({ id, timeout }) =>
            new Promise((resolve, reject) => {
                const channel = globalThis.__STORYBOOK_ADDONS_CHANNEL__;
                const listeners = {};
                const done = (fn) => (arg) => {
                    Object.entries(listeners).forEach(([event, listener]) => channel.off(event, listener));
                    clearTimeout(timer);
                    fn(arg);
                };
                const fail = (what) => done((arg) => reject(new Error(`${what}: ${arg?.message ?? arg?.description ?? arg}`)));
                listeners.storyRendered = done(resolve);
                listeners.storyErrored = fail('story errored');
                listeners.storyThrewException = fail('story threw');
                listeners.playFunctionThrewException = fail('play function threw');
                const timer = setTimeout(fail('no render'), timeout, 'timed out');
                Object.entries(listeners).forEach(([event, listener]) => channel.on(event, listener));
                channel.emit('forceRemount', { storyId: id });
            }),
        { id: storyId, timeout: RENDER_TIMEOUT_MS },
    );
}

export async function assertReducedMotion(page, storyId) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    try {
        await remount(page, storyId).catch((error) => {
            throw new Error(`${storyId} with prefers-reduced-motion: ${error.message}`);
        });
        const running = await page.evaluate(
            () =>
                new Promise((resolve) => {
                    // Two frames: transitions start on the frame after the style change.
                    requestAnimationFrame(() =>
                        requestAnimationFrame(() =>
                            resolve(
                                document
                                    .getAnimations()
                                    .filter((animation) => animation.playState === 'running' || animation.pending)
                                    .map((animation) => {
                                        const target = animation.effect?.target;
                                        const name = animation.animationName ?? animation.transitionProperty ?? 'script';
                                        return `${animation.constructor.name} "${name}" on ${target?.tagName?.toLowerCase() ?? '?'}${target?.className ? `.${String(target.className).split(' ').join('.')}` : ''}`;
                                    }),
                            ),
                        ),
                    );
                }),
        );
        if (running.length > 0) {
            throw new Error(`${storyId} animates under prefers-reduced-motion: reduce:\n  ${running.join('\n  ')}`);
        }
    } finally {
        await page.emulateMedia({ reducedMotion: null });
    }
}
