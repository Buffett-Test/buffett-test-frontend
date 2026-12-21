<template>
  <RouterLink class="home-link" to="/" lang="en">Buffett-Test</RouterLink>
</template>

<style scoped>
.home-link {
  display: inline-flex;
  align-items: center;
  min-height: var(--min-target);
  font: var(--fw-strong) var(--fs-meta)/var(--lh-meta) var(--font-body);
  color: inherit;
  text-decoration: none;
  text-underline-offset: var(--sp-1);
  white-space: nowrap;
}
.home-link:hover {
  text-decoration: underline;
  text-decoration-thickness: var(--tab-rule);
}
</style>
