class_name CookedCards

## Words for the report cards. What stands out most in a player's own session gives the title and the roast.

## stat -> [normal amount, title, roast, line for the card]
const NOTES: Dictionary = {
	"plates": [6.0, "The Self-Undresser", "Your armour asked for a transfer.", "Plates lost: %d"],
	"splats": [4.0, "Wall Inspector", "Every wall on this island has met your face.", "Walls met in person: %d"],
	"airtime": [20.0, "Frequent Flyer", "You spent more time in the air than the plane.", "Time spent tumbling: %.0f s"],
	"launched": [3.0, "Friendly Cannonball", "With friends like these you need no catapult.", "Thrown by friends: %d"],
	"launches": [3.0, "Menace to Teammates", "The titan sends its thanks for your help.", "Friends sent flying: %d"],
	"downed": [3.0, "Ground Inspector", "The ground and you should see other people.", "Times downed: %d"],
	"deaths": [2.0, "Stability Problem", "The world is less stable because of you. Literally.", "Suits used up: %d"],
	"faceplants": [4.0, "Nose First", "A hero landing uses the feet. We checked.", "Landings on the face: %d"],
	"landings": [6.0, "Ten Out of Ten", "Lovely landings. Shame about the parts in between.", "Landings on the feet: %d"],
	"catches": [2.0, "Safe Pair of Hands", "You caught them. They will never stop talking about it.", "Friends caught in the air: %d"],
	"caught": [2.0, "Luggage", "Carried. In every sense of the word.", "Times caught in the air: %d"],
	"punts": [2.0, "Emergency Services", "A kick is not on the list of medical procedures.", "Friends punted: %d"],
	"punted": [2.0, "The Football", "Handled with a boot, and all the better for it.", "Times punted: %d"],
	"pins": [8.0, "Bowling Champion", "The pins had families.", "Enemies bowled over: %d"],
	"strikes": [2.0, "Strike Force", "Three at once. Please return the shoes.", "Strikes: %d"],
	"fastballs": [2.0, "The Pitcher", "Your friends are not ammunition. They are great ammunition.", "Friends thrown at the enemy: %d"],
	"missile": [2.0, "Guided Missile", "No warhead. All head.", "Times fired like a missile: %d"],
	"damage": [1500.0, "Damage Sponge", "You blocked it all. With everything but the shield.", "Damage soaked up: %.0f"],
	"hits": [60.0, "Popular Target", "They like you. They all like you.", "Hits taken: %d"],
	"top_speed": [60.0, "Speed Record", "Fastest thing on the island, and not on purpose.", "Top speed out of control: %.0f m/s"],
}
const SPOTLESS: Array = ["Suspiciously Clean", "Not a scratch. Were you even here?"]
const SPARE: Array[String] = ["Also Present", "The Understudy", "Local Legend", "Plan B", "The Quiet One"]


static func make(hero: PetrelHero, tally: Dictionary, points: float) -> Dictionary:
	var ranked: Array = NOTES.keys().filter(func(stat: String) -> bool: return float(tally.get(stat, 0.0)) > 0.0)
	ranked.sort_custom(func(a: String, b: String) -> bool:
		var left: float = float(tally[a]) / float(NOTES[a][0])
		var right: float = float(tally[b]) / float(NOTES[b][0])
		return left > right if not is_equal_approx(left, right) else a < b)
	var lines: Array[String] = []
	for stat: String in ranked.slice(0, 6):
		lines.append(str(NOTES[stat][3]) % float(tally[stat]))
	return {"peer": hero.get_peer_id(), "hero": hero.get_kit().hero_id, "name": hero.get_kit().display_name, "tier": CookedLedger.tier_of(points),
		"score": points, "tally": tally.duplicate(), "ranked": ranked, "lines": lines, "title": SPOTLESS[0], "roast": SPOTLESS[1], "most_cooked": false}


## The strongest claim to a title wins it, everybody else takes the next thing they are known for.
static func tell_apart(cards: Array[Dictionary]) -> void:
	var taken: Array[String] = []
	var order: Array[Dictionary] = cards.duplicate()
	order.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["score"]) > float(b["score"]) if a["score"] != b["score"] else int(a["peer"]) < int(b["peer"]))
	if float(order[0]["score"]) > 0.0:
		order[0]["most_cooked"] = true
	for i: int in order.size():
		var card: Dictionary = order[i]
		var title: String = ""
		for stat: String in card["ranked"]:
			if not taken.has(str(NOTES[stat][1])):
				title = str(NOTES[stat][1])
				card["roast"] = str(NOTES[stat][2])
				break
		if title.is_empty():
			title = str(SPOTLESS[0]) if not taken.has(str(SPOTLESS[0])) else SPARE[i % SPARE.size()]
			card["roast"] = str(SPOTLESS[1]) if title == SPOTLESS[0] else "%s was here. We have a witness." % card["name"]
		card["title"] = title
		taken.append(title)
