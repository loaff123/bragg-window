export function sample(standards, id) {
  const s = standards.find((x) => x.name === (id === 'six' || id === 'seven' ? 'W' : id)) || standards[2]
  const input = {
    peaks: s.peaks.slice(),
    wavelength: s.wavelength,
    tolerance: 0.005,
    zero: 0.25,
    missing: 0,
    extra: 0,
  }
  if (id === 'shift') {
    input.peaks.splice(3, 1)
    input.peaks = input.peaks.map((v) => +(v + 0.16).toFixed(3))
    input.peaks.splice(2, 0, 51.8)
    Object.assign(input, { missing: 1, extra: 1, tolerance: 0.02 })
  } else if (id === 'fork') {
    input.peaks = input.peaks.slice(0, 5)
    input.missing = 2
  } else if (id === 'six' || id === 'seven') {
    input.peaks.length = id === 'six' ? 6 : 7
  } else if (id === 'fail') {
    input.peaks[3] += 0.8
  } else if (id !== s.name) throw Error('example')
  return input
}
