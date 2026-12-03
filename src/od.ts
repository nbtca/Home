export const od = {
  name: "陈正浩",
  age: 22,
  end: "2026-12-04T00:00:00+08:00",
}

export const isBirthdayOver = (now = Date.now()) => now >= Date.parse(od.end)

// Seconds into public/od/messages.m4a, measured from the recording.
export const tape = {
  // Onset of each "第 N 条留言", found from the silence before it.
  announce: [5.49, 45.56, 70.33, 117.66, 128.05, 174.21, 186.46, 211.37, 259.67],
  beeps: [6.84, 46.96, 71.78, 119.06, 129.45, 175.61, 187.91, 212.77, 261.07],
  playbackEnd: 386.5,
  greeting: 397.2,
  recordBeep: 400.69,
}
