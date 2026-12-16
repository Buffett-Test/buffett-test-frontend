<script setup>
const props = defineProps({ items: Array, active: String, label: String })
const emit = defineEmits(['choose'])

function move(event, index) {
  const count = props.items.length
  const next = {
    ArrowLeft: (index + count - 1) % count,
    ArrowRight: (index + 1) % count,
    Home: 0, End: count - 1,
  }[event.key]
  if (next == null) return
  event.preventDefault()
  event.currentTarget.parentElement.children[next].focus({ preventScroll: true })
  emit('choose', props.items[next].companyId)
}
</script>

<template>
  <div class="column" role="tablist" :aria-label="label">
    <button v-for="({ companyId, name }, i) in items" :key="companyId" role="tab"
      :id="'tab-' + companyId" aria-controls="detail" :aria-selected="active === companyId"
      :tabindex="(active ? active === companyId : i === 0) ? 0 : -1"
      @click="emit('choose', companyId)" @keydown="move($event, i)">
      <span v-if="label === '상세 항목'" class="mono" aria-hidden="true">{{ i ? 'II' : 'I' }} </span><span>{{ name }}</span>
    </button>
  </div>
</template>
