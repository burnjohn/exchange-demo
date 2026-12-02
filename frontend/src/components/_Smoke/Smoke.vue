<template>
    <section class="smoke">
        <h1 class="smoke__title">{{ label }}</h1>
        <p class="smoke__digits">0123456789</p>
    </section>
</template>

<script>
export default {
    name: 'Smoke',
    props: {
        label: { type: String, required: true },
    },
};
</script>

<style scoped>
.smoke {
    font-family: 'Archivo', system-ui, sans-serif;
}

.smoke__digits {
    font-stretch: 125%;
    font-variant-numeric: tabular-nums;
}
</style>
