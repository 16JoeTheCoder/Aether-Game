class_name RuneText
extends RefCounted

## Carved capitals for the chart: every letter is straight cuts on a 4 x 6 grid ("xy xy" points, a space lifts the pen).

const GLYPHS: Dictionary = {
	"A": "0602204246 0444", "B": "0006 0030413303 3344453606", "C": "4130100105163645", "D": "00204244260600", "E": "40000646 0333",
	"F": "400006 0333", "G": "41301001051636454323", "H": "0006 4046 0343", "I": "2026 1030 1636", "J": "4045361605",
	"K": "0006 400346", "L": "000646", "M": "0600234046", "N": "06004640", "O": "103041453616050110",
	"P": "06003041423303", "Q": "103041453616050110 2446", "R": "06003041423303 2346", "S": "413010010213334445361605", "T": "0040 2026",
	"U": "000516364540", "V": "002640", "W": "0016233640", "X": "0046 4006", "Y": "002340 2326", "Z": "00400646",
	"0": "103041453616050110 1531", "1": "112026 1636", "2": "01103041420646", "3": "00304132 1332 3344453606", "4": "36300444",
	"5": "400003334445361605", "6": "4010010516364544331304", "7": "00402226", "8": "103041423313020110 133344453616050413", "9": "4233130201103041453606",
	"'": "2021", "-": "1333", ".": "2526", ",": "2617", ":": "2122 2425", "?": "01103041422324 2526", "!": "2024 2526",
}


static func width(text: String, size: float) -> float:
	return maxf(0.0, text.length() * size * 0.82 - size * 0.16)


## Centred on `at`, which is the baseline. `halo` is drawn wider underneath.
static func draw(on: CanvasItem, at: Vector2, text: String, size: float, color: Color, halo: Color = Color.TRANSPARENT) -> void:
	var cell: float = size / 6.0
	var strokes: Array[PackedVector2Array] = []
	var x: float = at.x - width(text, size) * 0.5
	for letter: String in text.to_upper():
		for cut: String in str(GLYPHS.get(letter, "")).split(" ", false):
			var line: PackedVector2Array = PackedVector2Array()
			for i: int in range(0, cut.length() - 1, 2):
				line.append(Vector2(x + cut.substr(i, 1).to_int() * cell * 0.98, at.y - size + cut.substr(i + 1, 1).to_int() * cell))
			if line.size() > 1:
				strokes.append(line)
		x += size * 0.82
	if halo.a > 0.0:
		for line: PackedVector2Array in strokes:
			on.draw_polyline(line, halo, maxf(3.0, size * 0.34), true)
	for line: PackedVector2Array in strokes:
		on.draw_polyline(line, color, maxf(1.2, size * 0.12), true)
