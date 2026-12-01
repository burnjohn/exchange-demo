<template>
    <div>
        <progress-bar></progress-bar>
        <loader />
        <div class="workshop-header">
            <span class="workshop-header__title">AdExchange</span>
            <span class="workshop-header__badge">workshop</span>
            <router-link :to="{ name: 'finance-financialreport' }" class="workshop-header__link">Financial Report</router-link>
        </div>
        <div class="over-wrap">
            <router-view :key="$route.path"/>
            <notifications position="bottom center" :max="5" animation-type="velocity" width="400px">
                <template #body="props">
                    <div v-bind:class="{
                        'alert-danger': props.item.type === 'danger',
                        'alert-warning': props.item.type === 'warning',
                        'alert-primary': props.item.type === 'primary'
                    }" class="alert-dismissible">
                        <button type="button" @click="props.close" class="close">×</button>
                        {{ props.item.text }}
                    </div>
                </template>
            </notifications>
        </div>
    </div>
</template>

<script>
import ProgressBar from "@/js/views/ProgressBar.vue";

export default {
    name: 'App',
    components: { ProgressBar },
}
</script>

<style lang="scss" scoped>
.workshop-header {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 56px;
    padding: 0 20px;
    background: #2b3643;
    color: #fff;

    &__title {
        font-size: 18px;
        font-weight: 600;
    }

    &__badge {
        padding: 2px 8px;
        border-radius: 10px !important;
        background: #e7505a;
        font-size: 11px;
        text-transform: uppercase;
    }

    &__link {
        margin-left: 24px;
        color: #c2cad8;

        &.router-link-active,
        &:hover {
            color: #fff;
            text-decoration: none;
        }
    }
}
</style>
