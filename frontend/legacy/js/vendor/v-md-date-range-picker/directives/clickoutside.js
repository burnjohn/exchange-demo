function mounted (el, binding) {
  function documentHandler (e) {
    if (el.contains(e.target)) {
      return false;
    }
    if (binding.value) {
      binding.value(e);
    }
  }
  el.__vueClickOutside__ = documentHandler;
  document.addEventListener('click', documentHandler, true);
}

function unmounted (el) {
  document.removeEventListener('click', el.__vueClickOutside__, true);
  delete el.__vueClickOutside__;
}

export default {
  bind: mounted,
  beforeMount: mounted,
  update () {},
  updated () {},
  unbind: unmounted,
  unmounted,
};
