class_name ServerStats
extends Node

## Dedicated server only: one line a minute (`--stats=10` for every ten seconds) with what matters on a small machine.

var _every: float = 60.0
var _clock: float = 0.0
var _last_us: int = 0
var _worst_ms: float = 0.0
var _busy_ms: float = 0.0
var _ticks: int = 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	process_physics_priority = -1000
	_every = maxf(1.0, float(NetManager.option("--stats", "60")))


func _physics_process(delta: float) -> void:
	var now: int = Time.get_ticks_usec()
	if _last_us > 0:
		_worst_ms = maxf(_worst_ms, (now - _last_us) / 1000.0)
	_last_us = now
	_ticks += 1
	_busy_ms += Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0
	_clock += delta
	if _clock < _every:
		return
	var net: NetManager = get_parent() as NetManager
	var players: int = multiplayer.get_peers().size()
	var link: ENetConnection = (multiplayer.multiplayer_peer as ENetMultiplayerPeer).host if net.is_networked() else null
	var out: float = link.pop_statistic(ENetConnection.HOST_TOTAL_SENT_DATA) / _clock if link != null else 0.0
	var back: float = link.pop_statistic(ENetConnection.HOST_TOTAL_RECEIVED_DATA) / _clock if link != null else 0.0
	if not get_tree().paused:
		print("STATS players=%d tick_max_ms=%.1f worst_gap_ms=%.0f ticks_per_s=%.1f out_kBps_each=%.1f in_kBps_each=%.1f enemies=%d rss_mb=%d peak_mb=%d" % [
			players, _busy_ms / _ticks, _worst_ms, _ticks / _clock, out / 1000.0 / maxi(1, players), back / 1000.0 / maxi(1, players), get_tree().get_nodes_in_group("enemies").size(), _memory("VmRSS"), _memory("VmHWM")])
	_clock = 0.0
	_ticks = 0
	_busy_ms = 0.0
	_worst_ms = 0.0


func _memory(field: String) -> int:
	var file: FileAccess = FileAccess.open("/proc/self/status", FileAccess.READ)
	while file != null and not file.eof_reached():
		var line: String = file.get_line()
		if line.begins_with(field):
			return int(line) / 1024
	return 0
