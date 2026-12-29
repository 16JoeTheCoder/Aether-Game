class_name SynthBank
extends RefCounted

## Every sound we have no recording of: music stems, beast calls, weather, ambience. Computed once on worker threads and
## kept in user://synth, so only the very first start pays for it. All loops close without a click because every
## frequency in them is a whole number of cycles per loop.

const RATE: int = 22050
const VERSION: int = 1
const FOLDER: String = "user://synth"
const MUSIC_S: float = 16.0
## name -> seconds; negative = a loop.
const SOUNDS: Dictionary = {
	"pad": -MUSIC_S, "arp": -MUSIC_S, "bass": -MUSIC_S, "drums": -MUSIC_S, "dread": -MUSIC_S, "horns": -MUSIC_S,
	"wind": -8.0, "amb_birds": -12.0, "amb_night": -8.0, "amb_embers": -8.0, "amb_crystal": -12.0, "amb_rain": -6.0, "web_hum": -1.0,
	"thump": 0.55, "roar": 2.0, "howl": 1.9, "bellow": 1.5, "screech": 0.8, "growl": 0.9, "chirr": 0.5, "zap": 0.35, "thunder": 3.4, "sonic_crack": 1.6,
}
## A minor, F, C, G: four seconds each. Every stem follows the same bars, so any two can cross-fade.
const CHORDS: Array[Array] = [[110.0, 130.8125, 164.8125, 220.0], [87.3125, 130.8125, 174.625, 220.0], [130.8125, 164.8125, 196.0, 261.625], [98.0, 123.5, 146.8125, 196.0]]


static func stream(name: String, data: PackedByteArray) -> AudioStreamWAV:
	var wav: AudioStreamWAV = AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = RATE
	wav.data = data
	if float(SOUNDS[name]) < 0.0:
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_end = data.size() / 2
	return wav


## Runs on a worker thread.
static func bake(name: String) -> PackedByteArray:
	var path: String = "%s/%s_v%d.pcm" % [FOLDER, name, VERSION]
	if FileAccess.file_exists(path):
		return FileAccess.get_file_as_bytes(path)
	var seconds: float = absf(float(SOUNDS[name]))
	var count: int = int(RATE * seconds)
	var samples: PackedFloat32Array = PackedFloat32Array()
	samples.resize(count)
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = hash(name)
	match name:
		"pad", "arp", "bass", "drums", "dread", "horns":
			_music(name, samples, rng)
		"amb_birds", "amb_night", "amb_embers", "amb_crystal", "amb_rain", "wind", "web_hum":
			_ambience(name, samples, rng, seconds)
		_:
			_one_shot(name, samples, rng, seconds)
	var peak: float = 0.001
	for v: float in samples:
		peak = maxf(peak, absf(v))
	var data: PackedByteArray = PackedByteArray()
	data.resize(count * 2)
	for i: int in count:
		data.encode_s16(i * 2, int(samples[i] / peak * 26000.0))
	DirAccess.make_dir_recursive_absolute(FOLDER)
	var file: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if file != null:
		file.store_buffer(data)
	return data


static func _music(name: String, out: PackedFloat32Array, rng: RandomNumberGenerator) -> void:
	for i: int in out.size():
		var t: float = float(i) / RATE
		var bar: int = int(t / 4.0) % 4
		var chord: Array = CHORDS[bar]
		var into: float = fmod(t, 4.0)
		# Chords overlap their neighbours, so the harmony breathes instead of switching.
		var swell: float = smoothstep(0.0, 0.9, into) * (1.0 - smoothstep(3.2, 4.0, into) * 0.75)
		var v: float = 0.0
		match name:
			"pad":
				for n: int in 4:
					var f: float = float(chord[n])
					v += (sin(TAU * f * t) + 0.6 * sin(TAU * (f + 0.25) * t) + 0.18 * sin(TAU * f * 2.0 * t)) * (0.7 + 0.3 * sin(TAU * t * 0.125 * (n + 1)))
				v *= swell
			"horns":
				for n: int in 3:
					var f: float = float(chord[n])
					for h: int in range(1, 6):
						v += sin(TAU * f * h * t) / (h * 1.3) * clampf(into * 1.6 - h * 0.22, 0.0, 1.0)
				v *= swell * swell
			"arp":
				var step: int = int(t / 0.25)
				var at: float = fmod(t, 0.25)
				var f: float = float(chord[[0, 2, 1, 3, 2, 3, 1, 2][step % 8]]) * (4.0 if step % 16 >= 8 else 2.0)
				v = (sin(TAU * f * t) + 0.35 * sin(TAU * f * 2.0 * t)) * exp(-at * 13.0) * minf(1.0, at * 300.0) * (1.0 if step % 4 == 0 else 0.6)
			"bass":
				var at: float = fmod(t, 0.5)
				var f: float = float(chord[0]) * 0.5
				for h: int in range(1, 7):
					v += sin(TAU * f * h * t) / h * exp(-at * (2.0 + h * 1.4))
				v *= minf(1.0, at * 120.0)
			"drums":
				var beat: float = fmod(t, 1.0)
				v = sin(TAU * (46.0 * beat - 26.0 * exp(-beat * 18.0) / 18.0 * 4.0)) * exp(-beat * 7.0)
				var second: float = fmod(t + 0.375, 1.0)
				v += sin(TAU * 58.0 * second) * exp(-second * 11.0) * 0.55
				var snare: float = fmod(t + 0.5, 1.0)
				v += rng.randf_range(-1.0, 1.0) * exp(-snare * 17.0) * 0.4 + sin(TAU * 172.0 * snare) * exp(-snare * 20.0) * 0.3
				v += rng.randf_range(-1.0, 1.0) * exp(-fmod(t, 0.25) * 60.0) * 0.1
				if t > MUSIC_S - 1.0:
					var roll: float = fmod(t, 0.125)
					v += sin(TAU * 88.0 * roll) * exp(-roll * 22.0) * 0.6
			"dread":
				v = sin(TAU * 41.25 * t) + 0.8 * sin(TAU * 43.6875 * t) + 0.25 * sin(TAU * 58.3125 * t) * (0.5 + 0.5 * sin(TAU * 0.125 * t))
				var pulse: float = fmod(t, 2.0)
				v += sin(TAU * 48.0 * pulse) * (exp(-pulse * 9.0) + exp(-absf(pulse - 0.3) * 14.0) * 0.7) * 1.5
				v += sin(TAU * 207.625 * t + 2.0 * sin(TAU * 0.25 * t)) * 0.12
		out[i] = v


static func _ambience(name: String, out: PackedFloat32Array, rng: RandomNumberGenerator, seconds: float) -> void:
	var count: int = out.size()
	var low: float = 0.0
	var lower: float = 0.0
	match name:
		"web_hum":
			for i: int in count:
				var t: float = float(i) / RATE
				out[i] = sin(TAU * 98.0 * t) + 0.6 * sin(TAU * 196.0 * t + sin(TAU * 6.0 * t)) + 0.35 * sin(TAU * 294.0 * t) + 0.2 * sin(TAU * 591.0 * t)
			return
		"amb_night":
			for i: int in count:
				var t: float = float(i) / RATE
				for n: int in 3:
					var beat: float = fmod(t * (1.0 + n * 0.25) + n * 0.31, 1.0)
					out[i] += sin(TAU * (3900.0 + n * 410.0) * t) * (0.5 + 0.5 * sin(TAU * (32.0 + n * 5.0) * t)) * smoothstep(0.0, 0.08, beat) * (1.0 - smoothstep(0.35, 0.5, beat)) * (0.5 - n * 0.13)
		"amb_crystal":
			for note: int in 16:
				var f: float = [523.25, 659.25, 783.99, 987.77, 1174.66][rng.randi() % 5] * (2.0 if rng.randf() < 0.4 else 1.0)
				_add(out, rng.randf() * seconds, 3.0, func(t: float) -> float: return sin(TAU * f * t) * exp(-t * 1.6) * minf(1.0, t * 60.0) * 0.3 + sin(TAU * f * 2.76 * t) * exp(-t * 3.0) * 0.08)
		"amb_birds":
			for song: int in 11:
				var f: float = rng.randf_range(2100.0, 3900.0)
				var start: float = rng.randf() * seconds
				var loud: float = rng.randf_range(0.15, 0.6)
				var rate: float = rng.randf_range(5.0, 11.0)
				for note: int in rng.randi_range(2, 6):
					var bend: float = rng.randf_range(-900.0, 900.0)
					_add(out, start + note / rate, 0.7 / rate, func(t: float) -> float: return sin(TAU * (f * t + bend * t * t * rate)) * sin(PI * t * rate / 0.7) * loud)
		"amb_embers":
			for crack: int in 90:
				var loud: float = pow(rng.randf(), 3.0) * 2.0 + 0.15
				var f: float = rng.randf_range(900.0, 3800.0)
				_add(out, rng.randf() * seconds, 0.03, func(t: float) -> float: return sin(TAU * f * t) * exp(-t * 190.0) * loud)
	# A bed of filtered noise under everything; its ends are blended so the loop closes.
	var bed: PackedFloat32Array = PackedFloat32Array()
	var tail: int = int(RATE * 0.8)
	bed.resize(count + tail)
	var soft: float = {"amb_rain": 0.55, "amb_embers": 0.02, "wind": 0.08, "amb_birds": 0.05, "amb_night": 0.03, "amb_crystal": 0.12}[name]
	var gain: float = {"amb_rain": 1.0, "amb_embers": 5.0, "wind": 1.7, "amb_birds": 0.35, "amb_night": 0.5, "amb_crystal": 0.3}[name]
	for i: int in count + tail:
		low = lerpf(low, rng.randf_range(-1.0, 1.0), soft * (1.0 + 0.5 * sin(TAU * 2.0 * i / count)))
		lower = lerpf(lower, low, 0.4)
		bed[i] = lower * gain
	for i: int in count:
		var mix: float = clampf(float(i) / tail, 0.0, 1.0)
		out[i] += bed[i] * sqrt(mix) + (bed[count + i] * sqrt(1.0 - mix) if i < tail else 0.0)


## Adds a short sound into a loop, wrapping at its end.
static func _add(out: PackedFloat32Array, start: float, length: float, wave: Callable) -> void:
	var from: int = int(start * RATE)
	for i: int in int(length * RATE):
		var at: int = (from + i) % out.size()
		out[at] += float(wave.call(float(i) / RATE))


static func _one_shot(name: String, out: PackedFloat32Array, rng: RandomNumberGenerator, seconds: float) -> void:
	var phase: float = 0.0
	var low: float = 0.0
	var rough: float = 0.0
	for i: int in out.size():
		var t: float = float(i) / RATE
		var k: float = t / seconds
		var noise: float = rng.randf_range(-1.0, 1.0)
		var shape: float = smoothstep(0.0, 0.09, k) * (1.0 - smoothstep(0.55, 1.0, k))
		var v: float = 0.0
		match name:
			"thump":
				phase += TAU * (38.0 + 90.0 * exp(-t * 26.0)) / RATE
				v = sin(phase) * exp(-t * 8.0) + noise * exp(-t * 130.0) * 0.4
			"zap":
				rough = lerpf(rough, noise, 0.5)
				phase += TAU * (1500.0 - 1200.0 * k + 500.0 * rough) / RATE
				v = signf(sin(phase)) * exp(-t * 9.0) * 0.5 + rough * exp(-t * 16.0)
			"thunder", "sonic_crack":
				low = lerpf(low, noise, 0.02 + 0.5 * exp(-t * (26.0 if name == "thunder" else 60.0)))
				var rolls: float = 1.0 if name == "sonic_crack" else 0.6 + 0.4 * sin(TAU * 1.7 * t + 2.0 * sin(TAU * 0.6 * t))
				v = low * exp(-t * (1.1 if name == "thunder" else 3.0)) * 3.0 * rolls * minf(1.0, t * 220.0) + noise * exp(-t * 48.0)
				phase += TAU * (34.0 + 40.0 * exp(-t * 6.0)) / RATE
				v += sin(phase) * exp(-t * 2.2) * 0.8
			"howl":
				phase += TAU * (250.0 + 240.0 * smoothstep(0.0, 0.35, k) - 130.0 * smoothstep(0.6, 1.0, k) + 5.0 * sin(TAU * 5.5 * t)) / RATE
				v = (sin(phase) + 0.45 * sin(phase * 2.0) + 0.16 * sin(phase * 3.0) + noise * 0.05) * shape
			"screech":
				phase += TAU * (1250.0 + 700.0 * sin(PI * k) + 260.0 * sin(TAU * 41.0 * t)) / RATE
				v = (sin(phase) + 0.5 * sin(phase * 1.51) + noise * 0.3) * shape
			"chirr":
				phase += TAU * (900.0 + 500.0 * sin(TAU * 9.0 * t)) / RATE
				v = sin(phase) * (0.5 + 0.5 * signf(sin(TAU * 34.0 * t))) * shape
			"roar", "bellow", "growl":
				# A rough saw through two moving vowels, broken up by a flutter.
				var base: float = {"roar": 74.0, "bellow": 118.0, "growl": 58.0}[name]
				rough = lerpf(rough, noise, 0.06)
				phase += TAU * base * (1.0 + 0.45 * sin(PI * minf(1.0, k * 1.4)) + rough * 0.7) / RATE
				for h: int in range(1, 15):
					var f: float = base * h
					var vowel: float = exp(-pow((f - 430.0 - 260.0 * sin(PI * k)) / 210.0, 2.0)) + 0.6 * exp(-pow((f - 1050.0) / 260.0, 2.0)) + 0.35 / h
					v += sin(phase * h) * vowel
				v = (v + rough * 4.0) * shape * (0.72 + 0.28 * sin(TAU * (27.0 if name != "bellow" else 13.0) * t))
		out[i] = v
