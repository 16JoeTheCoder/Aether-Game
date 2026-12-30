class_name HeroGear
extends RefCounted

## Bolts generated gear onto a hero's skeleton. Placement is written in model space at the rest pose
## (+X the hero's left, +Z her front), so one set of numbers reads the same on every bone.

const META: StringName = &"hero_gear"
## Gear is authored facing -Z; the heroes face +Z.
const FRONT: Basis = Basis(Vector3(-1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, -1))


## Null (keep the old primitive) on a server, without a skeleton or without the file.
## `turn` is in degrees. With `along_bone` both offset and turn are in the bone's own axes (Y down the limb).
static func wear(animator: Node3D, id: String, bone: String, offset: Vector3, turn: Vector3 = Vector3.ZERO,
		slot: String = "", along_bone: bool = false, size: float = 1.0) -> Node3D:
	if NetManager.is_dedicated():
		return null
	var skeleton: Skeleton3D = animator.find_child("Skeleton3D", true, false) as Skeleton3D
	if skeleton == null or skeleton.find_bone(bone) < 0:
		return null
	var piece: Node3D = load_piece(id)
	if piece == null:
		return null
	var mount: BoneAttachment3D = BoneAttachment3D.new()
	mount.name = "Gear_" + id.get_slice(".", 2)
	mount.bone_name = bone
	skeleton.add_child(mount)
	mount.add_child(piece)
	var rest: Transform3D = skeleton.get_bone_global_rest(skeleton.find_bone(bone))
	var spin: Basis = Basis.from_euler(turn * (PI / 180.0))
	var basis: Basis = rest.basis.orthonormalized() * spin if along_bone else spin * FRONT
	piece.transform = rest.affine_inverse() * Transform3D(basis.scaled_local(Vector3.ONE * size), rest.origin + (rest.basis * offset if along_bone else offset))
	register(animator, slot, piece)
	return piece


## The model alone, for gear that hangs on something other than a bone (staff head, orbiting cards).
static func load_piece(id: String) -> Node3D:
	if NetManager.is_dedicated():
		return null
	var path: String = AssetResolver.get_path_for_role(id)
	if path.is_empty() or not ResourceLoader.exists(path):
		return null
	return Identity.model(path, Vector3.ONE * 0.2, Color.WHITE)


static func register(animator: Node3D, slot: String, piece: Node3D) -> void:
	if slot.is_empty() or piece == null:
		return
	var pieces: Dictionary[String, Node3D] = pieces_of(animator)
	pieces[slot] = piece
	animator.set_meta(META, pieces)


## Armour only, by slot: helmet, chest, pauldron_l/r, gauntlet_l/r, back, belt, greave_l/r.
static func pieces_of(animator: Node3D) -> Dictionary[String, Node3D]:
	if animator.has_meta(META):
		return animator.get_meta(META)
	var none: Dictionary[String, Node3D] = {}
	return none


static func part(piece: Node3D, child: String) -> Node3D:
	return piece.find_child(child, true, false) as Node3D if piece != null else null
