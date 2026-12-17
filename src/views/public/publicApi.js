// 공개 화면이 부르는 곳은 /v1/public/**뿐(설계 §3, G7)
export async function getPublic(path, signal) {
  const res = await fetch('/api/data/v1/public/' + path, { signal })
  return { status: res.status, body: res.ok ? await res.json() : null }
}
