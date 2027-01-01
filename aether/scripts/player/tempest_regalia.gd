class_name TempestRegalia
extends Node3D
## STUB by the lead so the tree parses. The regalia worker overwrites this whole file.
var _shown: bool = false
func setup(_animator: Node3D, _skeleton: Skeleton3D) -> void:
	pass
func show_helmet(on: bool, _instant: bool = false) -> void:
	_shown = on
func is_helmet_shown() -> bool:
	return _shown
func set_blaze(_amount: float) -> void:
	pass
func dress_weapon(_weapon: Node3D, _tier: int) -> void:
	pass
func set_weapon_charge(_amount: float) -> void:
	pass
