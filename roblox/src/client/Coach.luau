--!strict
-- The first minute. One stroke at a time, drawn on the screen, thrown at an old stone that never minds. Doing it moves on; walking or
-- pressing Skip goes straight to the fight. Somebody who has done it once never sees it again.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Config = require(ReplicatedStorage:WaitForChild("Shared").Config)
local Net = require(ReplicatedStorage.Shared.Net)
local Hud = require(script.Parent.Hud)
local Input = require(script.Parent.Input)
local Sound = require(script.Parent.Sound)

local Coach = {}
Coach.on = false
local L = Config.LOOK :: any
type Step = { stroke: string, el: string, say: string, keys: string, pad: string }
local STEPS: { Step } = {
	{ stroke = "tap", el = "fire", say = "Tap to throw fire", keys = "Click", pad = "Press R2" },
	{ stroke = "up", el = "earth", say = "Swipe up to raise the earth", keys = "Hold the mouse and draw up, or R", pad = "Flick the right stick up" },
	{ stroke = "side", el = "water", say = "Swipe across for water", keys = "Draw across, or Q and E", pad = "Flick the right stick across" },
	{ stroke = "circle", el = "air", say = "Now a circle, for air", keys = "Draw a circle, or F", pad = "Turn the right stick round" },
	{ stroke = "finish", el = "water", say = "Water, then air: they react", keys = "Q, then F", pad = "Across, then round" },
}
local DOWN: Step = { stroke = "down", el = "air", say = "Now swipe down", keys = "Draw down, or C", pad = "Flick the right stick down" }
local at = 0
local reacted = false
local clock = 0
local box = Hud.new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 46), Size = UDim2.fromOffset(430, 70), BackgroundColor3 = Hud.INK, BackgroundTransparency = 0.2, BorderSizePixel = 0, Visible = false }, Hud.gui)
Hud.round(box, 14)
Hud.fit(box, 430)
local boxEdge = Hud.edge(box, Hud.GOLD, 2, 0.2)
local line = Hud.text(box, { Position = UDim2.fromOffset(16, 6), Size = UDim2.new(1, -116, 0, 32), FontFace = Hud.HEAD, TextSize = 22, TextXAlignment = Enum.TextXAlignment.Left })
local keys = Hud.text(box, { Position = UDim2.fromOffset(16, 39), Size = UDim2.new(1, -116, 0, 22), TextSize = 15, TextXAlignment = Enum.TextXAlignment.Left })
local skip = Hud.new("TextButton", { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -12, 0.5, 0), Size = UDim2.fromOffset(84, 48), BackgroundColor3 = Color3.fromRGB(44, 40, 56), TextColor3 = Hud.PAPER, FontFace = Hud.HEAD, TextSize = 18, Text = "Skip", BorderSizePixel = 0 }, box)
Hud.round(skip, 10)
-- A fingertip that shows the stroke.
local tip = Hud.new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(40, 40), BackgroundColor3 = Hud.PAPER, BackgroundTransparency = 0.35, BorderSizePixel = 0, Visible = false }, Hud.gui)
Hud.round(tip)
local tipEdge = Hud.edge(tip, Hud.GOLD, 3)

local function show()
	local s = STEPS[at]
	if s.stroke == "finish" and reacted then
		s = DOWN
	end
	line.Text = L[s.el].sign .. "  " .. s.say
	line.TextColor3 = L[s.el].light
	boxEdge.Color = L[s.el].main
	tipEdge.Color = L[s.el].main
	keys.Text = if Input.pad then s.pad elseif UserInputService.TouchEnabled then "On the right of the screen  ·  " .. at .. " of " .. #STEPS else s.keys
end
local function leave()
	Coach.on = false
	Hud.lower(false)
	box.Visible, tip.Visible = false, false
	Net.Cast:FireServer("taught")
	Net.Cast:FireServer("enter")
	Hud.shout("Fight!", Hud.GOLD)
end
function Coach.start()
	if Coach.on or Players.LocalPlayer:GetAttribute("Taught") then
		return
	end
	Coach.on = true
	at = 1
	Hud.lower(true)
	box.Visible = true
	show()
end
skip.Activated:Connect(leave)

local lastWater, reactedAt = -9, -9
local function nextStep()
	at += 1
	Sound.ui("good")
	if at > #STEPS then
		leave()
	else
		show()
	end
end
-- Something was thrown: was it what is asked for?
function Coach.saw(stroke: string)
	if not Coach.on then
		return
	end
	if STEPS[at].stroke == stroke then
		nextStep()
	elseif stroke == "side" then
		lastWater = clock
	end
end
function Coach.paired(name: string)
	if Coach.on and STEPS[at].stroke == "finish" then
		DOWN.say = name .. "! Now swipe down"
		reacted, reactedAt = true, clock
		Sound.ui("good")
		show()
	end
end
function Coach.finished()
	if Coach.on and STEPS[at].stroke == "finish" then
		nextStep()
	end
end
function Coach.step(dt: number)
	clock += dt
	if not Coach.on then
		return
	end
	local s = STEPS[at].stroke
	if s == "finish" then
		if reacted and clock - reactedAt > Config.FINISH_SECS * 3 then
			reacted = false
			show()
		end
		s = if reacted then "down" elseif clock - lastWater < 3.5 then "circle" else "side"
	end
	tip.Visible = not Input.pad
	local k = (clock % 1.5) / 1.5
	local x, y = 0, 0
	if s == "up" then
		y = 60 - math.min(1, k * 1.6) * 120
	elseif s == "down" then
		y = -60 + math.min(1, k * 1.6) * 120
	elseif s == "side" then
		x = -70 + math.min(1, k * 1.6) * 140
	elseif s == "circle" then
		local a = math.min(1, k * 1.35) * math.pi * 2
		x, y = math.sin(a) * 52, -math.cos(a) * 52
	end
	local press = if s == "tap" then (if k > 0.35 and k < 0.6 then 0.7 else 1) else 1
	tip.Size = UDim2.fromOffset(40 * press, 40 * press)
	tip.Position = UDim2.new(0.72, x, 0.5, y)
	tip.BackgroundTransparency = if k > 0.86 then 0.35 + (k - 0.86) * 4 else 0.35
end

return Coach
