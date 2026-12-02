<template>
    <div class="page-head">
        <div class="container-fluid">
            <!-- BEGIN PAGE TITLE -->
            <div class="page-title">
                <h1> {{ title }}
                    <slot name="title"></slot>
                    <small>{{ small }}</small>
                    <tooltip v-if="tooltip.length" :content="tooltip" />
                </h1>
            </div>
            <div class="page-toolbar">


            </div>
            <slot name="right"></slot>
            <!-- END PAGE TITLE -->
        </div>
    </div>
</template>

<script>
export default {
    name: "PageHeadTitle",
    props: {
        title: {
            type: String,
            default: ''
        },
        small: {
            type: String,
            default: ''
        },
        tooltip: {
            type: String,
            default: ''
        }
    },

    mounted() {
        this.$root.setTitle(this.title);
    }
}
</script>

<style scoped>

</style>
