--!strict
-- What your hand does: a stroke anywhere on the right of the screen, with the mouse held down, or with the right stick.
-- Keep the thumb down after a stroke and drag, and you lead what you sent.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Strokes = require(ReplicatedStorage:WaitForChild("Shared").Strokes)
local Net = require(ReplicatedStorage.Shared.Net)

local Input = {}
Input.fighting = false -- somebody is faced: strokes are moves
Input.onStroke = nil :: ((stroke: string, side: number, swing: number) -> ())?
Input.onGreat = nil :: ((boolean) -> ())?
Input.onSwitch = nil :: (() -> ())?
Input.onDraw = nil :: (({ Strokes.Point }, boolean) -> ())? -- the points so far, for the trail; true when it is over
Input.lead = Vector2.zero
Input.great = false
Input.pad = false
Input.fresh = 0

local clock = 0
local LEAD = 74 -- px of the thumb for all of it
local points: { Strokes.Point } = {}
local began, moved = 0, 0
local active: InputObject? = nil
local cast = false -- this touch has made its move, and leads now
local from = Vector2.zero
local greatBy: InputObject? = nil
local greatFrom = Vector2.zero
local sent = 0

local function scale(): number
	local camera = workspace.CurrentCamera
	local v = if camera then camera.ViewportSize else Vector2.new(800, 400)
	return math.clamp(math.min(v.X, v.Y) / 390, 0.8, 2.4)
end
local function make(stroke: string, side: number, swing: number)
	if Input.onStroke then
		Input.onStroke(stroke, side, swing)
	end
end
local function finish()
	local k = scale()
	local stroke = Strokes.read(points, k)
	make(stroke, Strokes.side(points, stroke), Strokes.swing(points, clock - began, stroke, k))
end
local function thumb(v: Vector2): Vector2
	local k = LEAD * scale()
	local p = Vector2.new(v.X / k, -v.Y / k)
	return if p.Magnitude > 1 then p.Unit elseif p.Magnitude < 0.18 then Vector2.zero else p
end
local function mine(input: InputObject): boolean
	if input == active then
		return true
	end
	-- Some engines hand over a new object for every change of the same touch: the nearest one is it.
	local a, last = active, points[#points]
	return a ~= nil and last ~= nil and a.UserInputType == input.UserInputType and a.UserInputState == Enum.UserInputState.Begin
		and (Vector2.new(input.Position.X, input.Position.Y) - Vector2.new(last.x, last.y)).Magnitude < 160
end

function Input.greatDown(input: InputObject?)
	if Input.great then
		return
	end
	Input.great = true
	greatBy = input
	greatFrom = if input then Vector2.new(input.Position.X, input.Position.Y) else UserInputService:GetMouseLocation()
	Input.lead = Vector2.zero
	if Input.onGreat then
		Input.onGreat(true)
	end
end
function Input.greatUp()
	if Input.great then
		Input.great = false
		greatBy = nil
		Input.lead = Vector2.zero
		if Input.onGreat then
			Input.onGreat(false)
		end
	end
end

local KEYS: { [Enum.KeyCode]: { any } } = {
	[Enum.KeyCode.Q] = { "side", -1 },
	[Enum.KeyCode.E] = { "side", 1 },
	[Enum.KeyCode.R] = { "up", 0 },
	[Enum.KeyCode.F] = { "circle", 1 },
	[Enum.KeyCode.C] = { "down", 0 },
	[Enum.KeyCode.ButtonR2] = { "tap", 0 },
	[Enum.KeyCode.ButtonX] = { "tap", 0 },
	[Enum.KeyCode.ButtonB] = { "circle", 1 },
}
UserInputService.InputBegan:Connect(function(input, taken)
	local t = input.UserInputType
	if t == Enum.UserInputType.Touch or t == Enum.UserInputType.MouseButton1 then
		if taken or active or Input.great or not Input.fighting then
			return
		end
		local camera = workspace.CurrentCamera
		if t == Enum.UserInputType.Touch and camera and input.Position.X < camera.ViewportSize.X * 0.4 then
			return -- the left thumb walks
		end
		active, cast = input, false
		began, moved = clock, clock
		points = { { x = input.Position.X, y = input.Position.Y } }
		return
	end
	if taken and t == Enum.UserInputType.Keyboard then
		return
	end
	local key = KEYS[input.KeyCode]
	if key and Input.fighting then
		make(key[1], key[2], 0)
	elseif input.KeyCode == Enum.KeyCode.G or input.KeyCode == Enum.KeyCode.ButtonL2 then
		Input.greatDown(nil)
	elseif input.KeyCode == Enum.KeyCode.T or input.KeyCode == Enum.KeyCode.ButtonR1 then
		if Input.onSwitch then
			Input.onSwitch()
		end
	end
end)
UserInputService.InputChanged:Connect(function(input)
	local t = input.UserInputType
	if t == Enum.UserInputType.Gamepad1 and input.KeyCode == Enum.KeyCode.Thumbstick2 then
		Input.stick(Vector2.new(input.Position.X, input.Position.Y))
		return
	end
	local p = Vector2.new(input.Position.X, input.Position.Y)
	if Input.great then
		local by = greatBy
		if t == Enum.UserInputType.MouseMovement or (t == Enum.UserInputType.Touch and (input == by or (by and by.UserInputState == Enum.UserInputState.Begin))) then
			Input.lead = thumb(p - greatFrom)
		end
		return
	end
	local a = active
	if not a then
		return
	end
	local same = if a.UserInputType == Enum.UserInputType.MouseButton1 then t == Enum.UserInputType.MouseMovement else mine(input)
	if not same then
		return
	end
	local last = points[#points]
	if (p - Vector2.new(last.x, last.y)).Magnitude > 3 then
		moved = clock
	end
	if cast then
		Input.lead = thumb(p - from)
		points[#points] = { x = p.X, y = p.Y }
	else
		table.insert(points, { x = p.X, y = p.Y })
		if #points > 240 then
			table.remove(points, 2)
		end
		if Input.onDraw then
			Input.onDraw(points, false)
		end
	end
end)
UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.G or input.KeyCode == Enum.KeyCode.ButtonL2 then
		Input.greatUp()
		return
	end
	if Input.great and greatBy and (input == greatBy or input.UserInputType == greatBy.UserInputType) then
		Input.greatUp()
		return
	end
	if not active or not (input.UserInputType == active.UserInputType and (active.UserInputType == Enum.UserInputType.MouseButton1 or mine(input))) then
		return
	end
	if not cast then
		finish()
	end
	active = nil
	cast = false
	Input.lead = Vector2.zero
	if Input.onDraw then
		Input.onDraw(points, true)
	end
end)
UserInputService.WindowFocusReleased:Connect(function()
	active, cast = nil, false
	Input.lead = Vector2.zero
	Input.greatUp()
end)

-- The right stick: pushed out and let go is a stroke, all the way round is a circle, held there it leads.
local out, turned, lastAngle, outAt, stickCast = false, 0, 0, 0, false
local furthest = Vector2.zero
function Input.stick(v: Vector2)
	Input.pad = true
	if Input.great then
		Input.lead = if v.Magnitude > 0.2 then v else Vector2.zero
		return
	end
	if not Input.fighting then
		return
	end
	if v.Magnitude > 0.6 then
		local a = math.atan2(v.Y, v.X)
		if not out then
			out, turned, lastAngle, outAt, stickCast, furthest = true, 0, a, clock, false, v
		end
		turned += math.atan2(math.sin(a - lastAngle), math.cos(a - lastAngle))
		lastAngle = a
		if math.abs(turned) > 4.2 and not stickCast then
			stickCast = true
			make("circle", if turned < 0 then 1 else -1, 0)
		end
		if stickCast then
			Input.lead = v
		end
	elseif v.Magnitude < 0.3 and out then
		out = false
		Input.lead = Vector2.zero
		if not stickCast then
			local f = furthest
			local stroke = if math.abs(f.Y) > math.abs(f.X) then (if f.Y > 0 then "up" else "down") else "side"
			make(stroke, math.clamp(f.X, -1, 1), 0)
		end
	end
end

RunService.RenderStepped:Connect(function(dt)
	clock += dt
	-- A stroke that stops a moment is over, though the thumb is still down: from here on it leads.
	if active and not cast and Input.fighting then
		local rest = clock - moved
		local tap = Strokes.read(points, scale()) == "tap"
		if (not tap and rest > 0.1) or (tap and clock - began > 0.3) then
			finish()
			cast = true
			local p = points[#points]
			from = Vector2.new(p.x, p.y)
			if Input.onDraw then
				Input.onDraw(points, true)
			end
		end
	end
	if out and not stickCast and math.abs(turned) < 0.7 and clock - outAt > 0.26 then
		stickCast = true
		local f = furthest
		make(if math.abs(f.Y) > math.abs(f.X) then (if f.Y > 0 then "up" else "down") else "side", math.clamp(f.X, -1, 1), 0)
	end
	sent += dt
	if sent > 1 / 15 and (Input.lead.Magnitude > 0.1 or Input.great) then
		sent = 0
		Net.Lead:FireServer(Input.lead.X, Input.lead.Y)
	end
end)

return Input
