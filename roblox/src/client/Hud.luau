--!strict
-- The screen. Little of it, out of the thumbs' way, and never by colour alone: every element has its sign and its name.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Rules = require(Shared.Rules)
local Strokes = require(Shared.Strokes)
local Input = require(script.Parent.Input)
local Cam = require(script.Parent.Cam)
local Sound = require(script.Parent.Sound)

local Hud = {}
local L = Config.LOOK :: any
local player = Players.LocalPlayer
local INK, PAPER = Color3.fromRGB(18, 16, 24), Color3.fromRGB(246, 240, 228)
local GOLD, HURT, GOOD = Color3.fromRGB(255, 208, 92), Color3.fromRGB(255, 98, 86), Color3.fromRGB(132, 226, 160)
local HEAD = (Font :: any).new("rbxasset://fonts/families/TitilliumWeb.json", (Enum :: any).FontWeight.Bold) :: Font
local BODY = (Font :: any).new("rbxasset://fonts/families/BuilderSans.json", (Enum :: any).FontWeight.Medium) :: Font

local gui = Instance.new("ScreenGui")
gui.Name = "Elemental"
gui.ResetOnSpawn = false
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
gui.Parent = player:WaitForChild("PlayerGui")
Hud.gui = gui
local zoom = Instance.new("UIScale")
zoom.Parent = gui

local function new(cls: string, props: { [string]: any }, parent: Instance?): any
	local x = Instance.new(cls :: any) :: any
	for k, v in props do
		x[k] = v
	end
	x.Parent = parent
	return x
end
local function round(x: Instance, r: number?) -- without a number, as round as it goes
	new("UICorner", { CornerRadius = if r then UDim.new(0, r) else UDim.new(0.5, 0) }, x)
end
local function edge(x: Instance, color: Color3, thick: number, see: number?)
	return new("UIStroke", { Color = color, Thickness = thick, Transparency = see or 0, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, x)
end
-- Something wide, made to fit a narrow screen.
local wide: { { scale: UIScale, w: number } } = {}
local function fit(x: Instance, w: number)
	table.insert(wide, { scale = new("UIScale", {}, x), w = w })
end
local function text(parent: Instance, props: { [string]: any }): TextLabel
	local t: TextLabel = new("TextLabel", { BackgroundTransparency = 1, FontFace = BODY, TextColor3 = PAPER, TextStrokeColor3 = INK, TextStrokeTransparency = 0.35, TextSize = 16, Size = UDim2.fromOffset(200, 20) }, nil)
	for k, v in props do
		(t :: any)[k] = v
	end
	t.Parent = parent
	return t
end
Hud.new, Hud.text, Hud.round, Hud.edge, Hud.fit = new, text, round, edge, fit
Hud.INK, Hud.PAPER, Hud.GOLD, Hud.HEAD = INK, PAPER, GOLD, HEAD

-- ---------------------------------------------------------------- you: health, breath, what is in your hands
local me = new("Frame", { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -16), Size = UDim2.fromOffset(268, 46), BackgroundTransparency = 1 }, gui)
local function bar(y: number, h: number, color: Color3): Frame
	local back = new("Frame", { Position = UDim2.fromOffset(44, y), Size = UDim2.new(1, -44, 0, h), BackgroundColor3 = INK, BackgroundTransparency = 0.25, BorderSizePixel = 0 }, me)
	round(back)
	edge(back, INK, 1.5, 0.2)
	local fill = new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = color, BorderSizePixel = 0 }, back)
	round(fill)
	return fill
end
local hpFill = bar(10, 18, GOOD)
local breathFill = bar(33, 8, Color3.fromRGB(196, 220, 235))
local hpText = text(me, { Position = UDim2.fromOffset(44, 10), Size = UDim2.new(1, -44, 0, 18), FontFace = HEAD, TextSize = 15 })
local badge = new("Frame", { Position = UDim2.fromOffset(0, 5), Size = UDim2.fromOffset(38, 38), BackgroundColor3 = L.fire.dark, BorderSizePixel = 0 }, me)
round(badge)
local badgeEdge = edge(badge, L.fire.main, 2.5)
local badgeSign = text(badge, { Size = UDim2.fromScale(1, 1), TextSize = 20, Text = L.fire.sign })
local badgePower = text(badge, { Position = UDim2.fromOffset(20, 22), Size = UDim2.fromOffset(24, 18), FontFace = HEAD, TextSize = 15, TextColor3 = GOLD, Text = "" })

-- ---------------------------------------------------------------- the great move, over Jump
local great = new("TextButton", { AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(74, 74), BackgroundColor3 = INK, BackgroundTransparency = 0.3, AutoButtonColor = false, Text = "", BorderSizePixel = 0 }, gui)
round(great)
local greatEdge = edge(great, Color3.fromRGB(110, 106, 120), 3)
local greatFill = new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(0, 0), BackgroundColor3 = L.fire.main, BackgroundTransparency = 0.35, BorderSizePixel = 0 }, great)
round(greatFill)
local greatSign = text(great, { Size = UDim2.fromScale(1, 1), TextSize = 32, Text = "🔥", TextTransparency = 0.45 })
local greatKey = text(great, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 1, 2), Size = UDim2.fromOffset(120, 16), TextSize = 13, Text = "" })
great.InputBegan:Connect(function(input: InputObject)
	if input.UserInputType == Enum.UserInputType.Touch or input.UserInputType == Enum.UserInputType.MouseButton1 then
		Input.greatDown(input)
	end
end)
local pressed = false
great.MouseButton1Down:Connect(function() -- where a button does not say which finger it was
	if not Input.great then
		pressed = true
		Input.greatDown(nil)
	end
end)
great.MouseButton1Up:Connect(function()
	if pressed then
		pressed = false
		Input.greatUp()
	end
end)
great.InputEnded:Connect(function(input: InputObject)
	if input.UserInputType == Enum.UserInputType.MouseButton1 and Input.great then
		Input.greatUp()
	end
end)
local switch = new("TextButton", { AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(50, 50), BackgroundColor3 = INK, BackgroundTransparency = 0.35, AutoButtonColor = true, Text = "🎯", FontFace = HEAD, TextSize = 24, TextColor3 = PAPER, BorderSizePixel = 0 }, gui)
round(switch)
edge(switch, PAPER, 1.5, 0.6)
switch.Activated:Connect(function()
	if Input.onSwitch then
		Input.onSwitch()
	end
end)

-- ---------------------------------------------------------------- top: the round, and who is ahead
local top = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 6), Size = UDim2.fromOffset(236, 34), BackgroundColor3 = INK, BackgroundTransparency = 0.35, BorderSizePixel = 0 }, gui)
round(top)
local clockText = text(top, { Position = UDim2.fromOffset(12, 0), Size = UDim2.new(0, 60, 1, 0), FontFace = HEAD, TextSize = 19, TextXAlignment = Enum.TextXAlignment.Left })
local scoreText = text(top, { Position = UDim2.fromOffset(74, 0), Size = UDim2.new(1, -86, 1, 0), TextSize = 15, TextXAlignment = Enum.TextXAlignment.Right })
local feed = new("Frame", { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -10, 0, 54), Size = UDim2.fromOffset(230, 90), BackgroundTransparency = 1 }, gui)
new("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, HorizontalAlignment = Enum.HorizontalAlignment.Right, Padding = UDim.new(0, 2) }, feed)
local lines, order = {} :: { TextLabel }, 0
function Hud.line(s: string, color: Color3?)
	order += 1
	local t = text(feed, { Text = s, TextSize = 14, Size = UDim2.fromOffset(230, 18), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = color or PAPER, LayoutOrder = order })
	table.insert(lines, t)
	if #lines > 4 then
		(table.remove(lines, 1) :: any):Destroy()
	end
	task.delay(5, function()
		local i = table.find(lines, t)
		if i then
			table.remove(lines, i)
			t:Destroy()
		end
	end)
end

-- ---------------------------------------------------------------- what you just did
local name = text(gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -72), Size = UDim2.fromOffset(420, 30), FontFace = HEAD, TextSize = 24, Text = "" })
local under = text(gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -100), Size = UDim2.fromOffset(420, 20), TextSize = 15, Text = "" })
local big = text(gui, { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.24), Size = UDim2.fromOffset(640, 60), FontFace = HEAD, TextSize = 46, Text = "" })
fit(big, 470)
local nameTill, bigTill = 0, 0
function Hud.say(s: string, color: Color3, small: string?, secs: number?)
	name.Text, name.TextColor3 = s, color
	under.Text = small or ""
	nameTill = os.clock() + (secs or 1.3)
end
function Hud.lower(v: boolean) -- out of the lessons' way
	big.Position = UDim2.fromScale(0.5, if v then 0.42 else 0.24)
end
function Hud.shout(s: string, color: Color3, secs: number?)
	big.Text, big.TextColor3 = s, color
	big.TextTransparency = 0
	bigTill = os.clock() + (secs or 1.6)
	big.TextSize = 62
	TweenService:Create(big, TweenInfo.new(0.22, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { TextSize = 46 }):Play()
end

-- ---------------------------------------------------------------- numbers off whoever you strike, or are struck by
local numbers: { { g: BillboardGui, t: TextLabel, at: Attachment, born: number, side: number } } = {}
for i = 1, 14 do
	local at = Instance.new("Attachment")
	at.Name = "Number"
	at.Parent = workspace.Terrain
	local g = new("BillboardGui", { Size = UDim2.fromOffset(120, 40), AlwaysOnTop = true, LightInfluence = 0, Enabled = false, Adornee = at }, at)
	numbers[i] = { g = g, t = text(g, { Size = UDim2.fromScale(1, 1), FontFace = HEAD, TextSize = 24 }), at = at, born = -9, side = 0 }
end
local turn = 0
function Hud.number(p: Vector3, s: string, color: Color3, size: number)
	turn = turn % #numbers + 1
	local n = numbers[turn]
	n.at.WorldPosition = p + Vector3.new(0, 3.4, 0)
	n.t.Text, n.t.TextColor3, n.t.TextSize = s, color, size
	n.born, n.side = os.clock(), (turn % 3 - 1) * 22
	n.g.Enabled = true
end

-- ---------------------------------------------------------------- the stroke, drawn as you make it
local dots: { Frame } = {}
for i = 1, 18 do
	local d = new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(10, 10), BackgroundColor3 = PAPER, BorderSizePixel = 0, Visible = false, ZIndex = 0 }, gui)
	round(d)
	dots[i] = d
end
local dotTill = 0
Input.onDraw = function(points: { Strokes.Point }, over: boolean)
	local z = zoom.Scale
	local off = gui.AbsolutePosition
	local n = #points
	for i, d in dots do
		local u = (i - 1) / (#dots - 1)
		local q = points[math.max(1, math.floor(1 + (n - 1) * u + 0.5))]
		d.Position = UDim2.fromOffset((q.x - off.X) / z, (q.y - off.Y) / z)
		d.Size = UDim2.fromOffset(4 + u * 9, 4 + u * 9)
		d.BackgroundTransparency = 0.75 - u * 0.55
		d.Visible = n > 2
	end
	dotTill = os.clock() + (if over then 0.16 else 5)
end

-- ---------------------------------------------------------------- over every head
local tags: { [Model]: { g: BillboardGui, fill: Frame, name: TextLabel, state: TextLabel, mark: TextLabel, shown: string } } = {}
local STATE = { frozen = "❄️ Frozen", stun = "💫 Dazed", fell = "⬇️ Down" }
function Hud.tag(m: Model)
	if tags[m] or m == player.Character then
		return
	end
	local head = m:FindFirstChild("Head") or m:FindFirstChild("HumanoidRootPart")
	if not head then
		return
	end
	local g = new("BillboardGui", { Size = UDim2.fromOffset(150, 52), StudsOffsetWorldSpace = Vector3.new(0, 3.1, 0), AlwaysOnTop = true, LightInfluence = 0, MaxDistance = 170, Adornee = head }, gui)
	local n = text(g, { Size = UDim2.new(1, 0, 0, 18), Position = UDim2.fromOffset(0, 16), TextSize = 14, Text = m:GetAttribute("Title") or m.Name })
	local state = text(g, { Size = UDim2.new(1, 0, 0, 16), TextSize = 14, Text = "", FontFace = HEAD })
	local back = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 36), Size = UDim2.fromOffset(84, 7), BackgroundColor3 = INK, BackgroundTransparency = 0.2, BorderSizePixel = 0 }, g)
	round(back)
	local fill = new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = HURT, BorderSizePixel = 0 }, back)
	round(fill)
	local mark = text(g, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(0.5, -46, 0, 30), Size = UDim2.fromOffset(20, 18), TextSize = 14, Text = "" })
	tags[m] = { g = g, fill = fill, name = n, state = state, mark = mark, shown = "" }
end

-- Whoever you face has a ring round them.
local lock = new("BillboardGui", { Size = UDim2.fromScale(7, 7), AlwaysOnTop = true, LightInfluence = 0, Enabled = false }, gui)
local lockRing = new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(0.86, 0.86), BackgroundTransparency = 1 }, lock)
round(lockRing)
local lockEdge = edge(lockRing, GOLD, 2, 0.3)

-- Struck: the edges redden, softly. No flash.
local red = new("Frame", { Size = UDim2.fromScale(2, 2), Position = UDim2.fromScale(-0.5, -0.5), BackgroundColor3 = HURT, BackgroundTransparency = 1, BorderSizePixel = 0, ZIndex = -5 }, gui)
local redK = 0
function Hud.struck(k: number)
	redK = math.min(1, redK + k)
end

-- ---------------------------------------------------------------- the end of a round
local card = new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.47), Size = UDim2.fromOffset(330, 270), BackgroundColor3 = INK, BackgroundTransparency = 0.12, BorderSizePixel = 0, Visible = false }, gui)
round(card, 16)
edge(card, GOLD, 2, 0.3)
fit(card, 330)
local cardTitle = text(card, { Position = UDim2.fromOffset(0, 12), Size = UDim2.new(1, 0, 0, 30), FontFace = HEAD, TextSize = 25 })
local rows: { { TextLabel } } = {}
for i = 1, 6 do
	local y = 44 + i * 26
	rows[i] = {
		text(card, { Position = UDim2.fromOffset(24, y), Size = UDim2.fromOffset(200, 24), TextXAlignment = Enum.TextXAlignment.Left, TextSize = 17 }),
		text(card, { Position = UDim2.new(1, -104, 0, y), Size = UDim2.fromOffset(80, 24), TextXAlignment = Enum.TextXAlignment.Right, TextSize = 17, FontFace = HEAD }),
	}
end
local cardFoot = text(card, { Position = UDim2.new(0, 0, 1, -36), Size = UDim2.new(1, 0, 0, 24), TextSize = 15, TextColor3 = GOLD })
function Hud.over(list: { any }, win: number, mine: number)
	cardTitle.Text = if win == mine then "👑 You win the round!" elseif list[1] and list[1].kos > 0 then "👑 " .. list[1].name .. " wins" else "Nobody took it"
	for i, r in rows do
		local x = list[i]
		r[1].Text = if x then i .. ".  " .. x.name .. (if x.bot then "  · bot" else "") else ""
		r[2].Text = if x then x.kos .. " KO" .. (if x.kos == 1 then "" else "s") else ""
		r[1].TextColor3 = if x and x.id == mine then GOLD else PAPER
		r[2].TextColor3 = r[1].TextColor3
	end
	local rank, on = player:GetAttribute("Rank"), player:GetAttribute("RankOn")
	cardFoot.Text = if rank then rank .. (if on and on < 100 then "  ·  " .. on .. "% to the next rank" else "") else ""
	card.Visible = true
end
function Hud.closeCard()
	card.Visible = false
end

-- ---------------------------------------------------------------- the list of moves, and the switches, behind one button
local menuButton = new("TextButton", { Position = UDim2.fromOffset(10, 8), Size = UDim2.fromOffset(46, 46), BackgroundColor3 = INK, BackgroundTransparency = 0.35, Text = "", BorderSizePixel = 0 }, gui)
round(menuButton, 12)
for i = -1, 1 do
	new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.new(0.5, 0, 0.5, i * 7), Size = UDim2.fromOffset(20, 3), BackgroundColor3 = PAPER, BorderSizePixel = 0 }, menuButton)
end
local menu = new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(560, 330), BackgroundColor3 = INK, BackgroundTransparency = 0.06, BorderSizePixel = 0, Visible = false, ZIndex = 20 }, gui)
round(menu, 16)
edge(menu, PAPER, 1.5, 0.7)
fit(menu, 560)
text(menu, { Position = UDim2.fromOffset(20, 10), Size = UDim2.fromOffset(320, 28), FontFace = HEAD, TextSize = 22, Text = "Every move", TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
do
	local HEADS = { "", "Standing", "Moving at them", "Moving back" }
	for i, h in HEADS do
		text(menu, { Position = UDim2.fromOffset(20 + (i - 1) * 132, 40), Size = UDim2.fromOffset(128, 20), TextSize = 14, Text = h, TextColor3 = GOLD, TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
	end
	local ROWS = { { "tap", "Tap" }, { "up", "Swipe up" }, { "side", "Swipe across" }, { "circle", "Circle" } }
	for r, row in ROWS do
		local el = Config.HOME[row[1]]
		local y = 40 + r * 25
		text(menu, { Position = UDim2.fromOffset(20, y), Size = UDim2.fromOffset(130, 22), TextSize = 15, Text = L[el].sign .. " " .. row[2], TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
		for c, stance in { "still", "toward", "back" } do
			text(menu, { Position = UDim2.fromOffset(20 + c * 132, y), Size = UDim2.fromOffset(130, 22), TextSize = 15, Text = Config.MOVES[row[1] .. "." .. stance].name, TextColor3 = L[el].light, TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
		end
	end
	local s = "⬇ Swipe down, as your last element:  "
	for i, el in Config.ELEMENTS do
		s ..= L[el].sign .. " " .. Config.MOVES["down." .. el].name .. (if i < 4 then "   " else "")
	end
	text(menu, { Position = UDim2.fromOffset(20, 168), Size = UDim2.fromOffset(520, 20), TextSize = 13, Text = s, TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
	text(menu, { Position = UDim2.fromOffset(20, 194), Size = UDim2.fromOffset(520, 20), TextSize = 14, TextColor3 = GOLD, Text = "Hit with one element, then another, and they react", TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
	local i = 0
	for _, pr in { { "water", "air" }, { "fire", "air" }, { "fire", "earth" }, { "water", "fire" }, { "water", "earth" }, { "air", "earth" } } do
		local pair = Rules.pair(pr[1], pr[2]) :: Config.Pair
		text(menu, { Position = UDim2.fromOffset(20 + (i % 3) * 176, 216 + (i // 3) * 21), Size = UDim2.fromOffset(174, 20), TextSize = 14, Text = L[pr[1]].sign .. " + " .. L[pr[2]].sign .. "  " .. pair.name, TextXAlignment = Enum.TextXAlignment.Left, ZIndex = 21 })
		i += 1
	end
end
local function toggle(x: number, label: string, get: () -> boolean, set: (boolean) -> ())
	local b = new("TextButton", { Position = UDim2.fromOffset(x, 276), Size = UDim2.fromOffset(166, 44), BackgroundColor3 = Color3.fromRGB(44, 40, 56), TextColor3 = PAPER, FontFace = BODY, TextSize = 16, BorderSizePixel = 0, ZIndex = 21 }, menu)
	round(b, 10)
	local function show()
		b.Text = label .. ": " .. (if get() then "on" else "off")
	end
	b.Activated:Connect(function()
		set(not get())
		show()
		Sound.ui("tick")
	end)
	show()
end
toggle(20, "Sound", function()
	return Sound.on
end, function(v)
	Sound.on = v
end)
toggle(196, "Camera shake", function()
	return Cam.shaking
end, function(v)
	Cam.shaking = v
end)
local close = new("TextButton", { Position = UDim2.fromOffset(372, 276), Size = UDim2.fromOffset(168, 44), BackgroundColor3 = GOLD, TextColor3 = INK, FontFace = HEAD, TextSize = 18, Text = "Back to it", BorderSizePixel = 0, ZIndex = 21 }, menu)
round(close, 10)
local function open(v: boolean)
	menu.Visible = v
	Sound.ui("tick")
end
menuButton.Activated:Connect(function()
	open(not menu.Visible)
end)
close.Activated:Connect(function()
	open(false)
end)

-- ---------------------------------------------------------------- every frame
local shownHp, breath, greatWas = 100, 100, false
function Hud.step(dt: number, m: Model?, target: Model?)
	local camera = workspace.CurrentCamera
	local view = if camera then camera.ViewportSize else Vector2.new(800, 400)
	zoom.Scale = math.clamp(math.min(view.X, view.Y) / 400, 0.78, 1.7)
	local z = zoom.Scale
	local touch = UserInputService.TouchEnabled
	-- Roblox's Jump: 70 px on a phone, 120 on a tablet, in the bottom right corner.
	local small = math.min(view.X, view.Y) <= 500
	local jump = if small then Vector2.new(60, 55) else Vector2.new(110, 150)
	if touch then
		great.Position = UDim2.new(1, -(jump.X + 12) / z, 1, -((if small then 92 else 218) + 46 * z) / z)
		switch.Position = UDim2.new(1, -(jump.X + 12) / z - 74, 1, -((if small then 92 else 218) + 20 * z) / z)
	else
		great.Position = UDim2.new(1, -66, 1, -80)
		switch.Position = UDim2.new(1, -140, 1, -62)
	end
	greatKey.Text = if touch then "" elseif Input.pad then "Hold L2" else "Hold G"
	local low = if view.Y > view.X and touch then -200 / z else -14
	me.Position = UDim2.new(0.5, 0, 1, low)
	name.Position, under.Position = UDim2.new(0.5, 0, 1, low - 58), UDim2.new(0.5, 0, 1, low - 86)
	for _, x in wide do
		x.scale.Scale = math.min(1, (view.X / z - 12) / x.w)
	end

	local fighting = target ~= nil
	switch.Visible = fighting
	if m then
		local hp = m:GetAttribute("Hp") or 100
		shownHp += (hp - shownHp) * math.min(1, dt * 12)
		hpFill.Size = UDim2.fromScale(math.clamp(shownHp / 100, 0.02, 1), 1)
		hpFill.BackgroundColor3 = if hp > 55 then GOOD elseif hp > 28 then GOLD else HURT
		hpText.Text = tostring(hp)
		breath += ((m:GetAttribute("Breath") or 100) - breath) * math.min(1, dt * 8)
		breathFill.Size = UDim2.fromScale(math.clamp(breath / 100, 0.02, 1), 1)
		breathFill.BackgroundColor3 = if breath < 18 then HURT else Color3.fromRGB(196, 220, 235)
		local el = m:GetAttribute("Used") or "fire"
		local c = L[el]
		badge.BackgroundColor3, badgeEdge.Color, badgeSign.Text = c.dark, c.main, c.sign
		local power = m:GetAttribute("Power") or 1
		badgePower.Text = if power == 3 then "III" elseif power == 2 then "II" else ""
		local g = (m:GetAttribute("Great") or 0) / Config.GREAT.need
		local full = g >= 1
		greatFill.Size = UDim2.fromScale(g, g)
		greatFill.BackgroundColor3 = c.main
		greatSign.Text = c.sign
		greatSign.TextTransparency = if full then 0 else 0.5
		greatEdge.Color = if full then GOLD else Color3.fromRGB(110, 106, 120)
		greatEdge.Thickness = if full then 3 + math.sin(os.clock() * 6) * 1.2 else 3
		if full and not greatWas then
			local G = (Config.GREAT :: any)[el]
			Hud.say("Your great move is ready", GOLD, if touch then "Press the glowing sign, drag to lead it, let go" elseif Input.pad then "Hold L2, lead it with the right stick, let go" else "Hold G, lead it with the mouse, let go", 4)
			Sound.ui("good")
			local _ = G
		end
		greatWas = full
	end
	local left = workspace:GetAttribute("Left")
	if type(left) == "number" then
		clockText.Text = if workspace:GetAttribute("On") then string.format("%d:%02d", left // 60, left % 60) else "Next round in " .. left
		local kos = m and m:GetAttribute("Kos") or 0
		local lead = workspace:GetAttribute("LeadKos") or 0
		scoreText.Visible = workspace:GetAttribute("On") == true
		clockText.Size = UDim2.new(0, if scoreText.Visible then 60 else 200, 1, 0)
		scoreText.Text = "You " .. kos .. "   ·   Best " .. lead .. " of " .. Config.ROUND.first
	end
	local now = os.clock()
	local fade = math.clamp((nameTill - now) / 0.35, 0, 1)
	name.TextTransparency, name.TextStrokeTransparency = 1 - fade, 1 - fade * 0.65
	under.TextTransparency, under.TextStrokeTransparency = 1 - fade, 1 - fade * 0.65
	if now > bigTill then
		big.TextTransparency = math.min(1, big.TextTransparency + dt * 4)
	end
	big.TextStrokeTransparency = 0.3 + big.TextTransparency * 0.7
	redK = math.max(0, redK - dt * 2.2)
	red.BackgroundTransparency = 1 - redK * 0.22
	if now > dotTill and dots[1].Visible then
		for _, d in dots do
			d.Visible = false
		end
	end
	for _, n in numbers do
		if n.g.Enabled then
			local k = (now - n.born) / 0.8
			n.g.Enabled = k < 1
			n.g.StudsOffset = Vector3.new(0, k * 2.4, 0)
			n.t.TextTransparency = math.clamp((k - 0.6) / 0.4, 0, 1)
			n.t.TextStrokeTransparency = 0.2 + n.t.TextTransparency * 0.8
			n.t.Position = UDim2.fromOffset(n.side, 0)
		end
	end
	local crowned = workspace:GetAttribute("Lead")
	local mine = m and m:FindFirstChild("HumanoidRootPart") :: BasePart?
	for x, t in tags do
		if not x.Parent then
			t.g:Destroy()
			tags[x] = nil
			continue
		end
		if x == player.Character then
			t.g:Destroy()
			tags[x] = nil
			continue
		end
		local down = x:GetAttribute("Down") == true
		t.g.Enabled = not down
		if not down then
			t.fill.Size = UDim2.fromScale(math.clamp((x:GetAttribute("Hp") or 100) / 100, 0.02, 1), 1)
			local power = x:GetAttribute("Power") or 1
			local s = (if x:GetAttribute("Fighter") == crowned and (workspace:GetAttribute("LeadKos") or 0) > 0 then "👑 " else "") .. (x:GetAttribute("Title") or x.Name) .. (if x:GetAttribute("Bot") then " · bot" else "") .. (if power > 1 then (if power == 3 then "  III" else "  II") else "")
			if s ~= t.shown then
				t.shown, t.name.Text = s, s
			end
			t.state.Text = STATE[x:GetAttribute("Held") or ""] or ""
			local mark = x:GetAttribute("Mark")
			t.mark.Text = if mark and mark ~= "" then L[mark].sign else ""
			t.name.TextColor3 = if x == target then GOLD else PAPER
			local r = x:FindFirstChild("HumanoidRootPart") :: BasePart?
			t.name.Visible = x == target or (mine ~= nil and r ~= nil and (r.Position - mine.Position).Magnitude < 42) -- far off, the bar is enough
		end
	end
	local root = target and target:FindFirstChild("HumanoidRootPart")
	lock.Enabled = root ~= nil
	if root then
		lock.Adornee = root :: BasePart
		lockEdge.Transparency = 0.35 + math.sin(now * 5) * 0.12
	end
end

return Hud
