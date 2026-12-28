--!strict
-- A player's own side: who they face, what their strokes ask for, and what they are told.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)
local Strokes = require(Shared.Strokes)
local Drive = require(Shared.Drive)
local Net = require(Shared.Net)
local Input = require(script.Parent.Input)
local Cam = require(script.Parent.Cam)
local Look = require(script.Parent.Look)
local Hud = require(script.Parent.Hud)
local Coach = require(script.Parent.Coach)
local Sound = require(script.Parent.Sound)

local L = Config.LOOK :: any
local STROKE: { [string]: string } = {} -- the stroke each element is home to
for stroke, el in Config.HOME do
	STROKE[el] = stroke
end
local player = Players.LocalPlayer
local target: Model? = nil
local keep = 0 -- a target you chose is kept this long whatever comes nearer

local function rootOf(m: Model?): BasePart?
	local r = m and m:FindFirstChild("HumanoidRootPart")
	return if r and r:IsA("BasePart") then r else nil
end
local function idOf(m: Model?): number
	return (m and m:GetAttribute("Fighter")) or 0
end

-- ---------------------------------------------------------------- everybody who fights
local fighters: { Model } = {}
local function watch(m: Instance)
	if not m:IsA("Model") then
		return
	end
	local function add()
		if m:GetAttribute("Fighter") and m.Parent and not table.find(fighters, m) then
			table.insert(fighters, m)
			Look.add(m)
			if not m:GetAttribute("Golem") then
				Hud.tag(m)
			end
		end
	end
	add()
	m:GetAttributeChangedSignal("Fighter"):Connect(function()
		task.defer(function()
			Look.add(m)
			add()
		end)
	end)
end
local function folder(f: Instance)
	for _, m in f:GetChildren() do
		task.spawn(watch, m)
	end
	f.ChildAdded:Connect(function(m)
		task.defer(watch, m) -- when all of it is there
	end)
end
folder(workspace)
task.spawn(function()
	folder(workspace:WaitForChild("Bots"))
end)

-- ---------------------------------------------------------------- who you face
local function can(m: Model): boolean
	local mine, r = rootOf(player.Character), rootOf(m)
	if not mine or not r or m == player.Character or m:GetAttribute("Down") then
		return false
	end
	local far = (r.Position - mine.Position).Magnitude
	if m:GetAttribute("Golem") then
		return far < 46 and not (player.Character :: Model):GetAttribute("Ring")
	end
	return far < Config.LOCK and m:GetAttribute("Ring") == true and (player.Character :: Model):GetAttribute("Ring") == true
end
local function pick(skip: Model?): Model?
	local mine = rootOf(player.Character)
	local camera = workspace.CurrentCamera
	if not mine or not camera then
		return nil
	end
	local best, score = nil :: Model?, math.huge
	for _, m in fighters do
		if m ~= skip and can(m) then
			local to = (rootOf(m) :: BasePart).Position - mine.Position
			local ahead = camera.CFrame.LookVector:Dot(to.Unit)
			local s = to.Magnitude * (1.5 - ahead * 0.5) + (if m:GetAttribute("Shield") then 30 else 0)
			if s < score then
				best, score = m, s
			end
		end
	end
	return best
end
Input.onSwitch = function()
	local other = pick(target)
	if other then
		target = other
		keep = os.clock() + 6
		Sound.ui("tick")
	end
end

-- ---------------------------------------------------------------- strokes
Input.onStroke = function(stroke, side, swing)
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local mine, them = rootOf(char), rootOf(target)
	if not char or not hum or not mine then
		return
	end
	local ahead, across = 0, 0
	if them then
		local to = Vector3.new(them.Position.X - mine.Position.X, 0, them.Position.Z - mine.Position.Z)
		local dir = if to.Magnitude > 0.1 then to.Unit else mine.CFrame.LookVector
		local go = hum.MoveDirection
		if go.Magnitude < 0.05 then -- no thumb on the stick: how they are moving says it
			go = Vector3.new(mine.AssemblyLinearVelocity.X, 0, mine.AssemblyLinearVelocity.Z) / Config.WALK
			go = if go.Magnitude > 0.5 and not Drive.busy(mine) then go else Vector3.zero
		end
		ahead = go:Dot(dir)
		across = go:Dot(Vector3.new(-dir.Z, 0, dir.X))
	end
	Net.Cast:FireServer(stroke, Strokes.stance(ahead, across), side, swing, idOf(target))
end
Input.onGreat = function(down)
	Net.Cast:FireServer(if down then "great" else "drop", "still", 0, 0, idOf(target))
end

-- ---------------------------------------------------------------- what happened
local placed = 0
local greatOf: { [number]: number } = {}
local function leads(): boolean -- something of yours is up there
	for _, by in greatOf do
		if by == Look.me then
			return true
		end
	end
	return false
end
Look.told = function(e: any)
	local mine = Look.me
	if e.e == "push" then
		local r = rootOf(player.Character)
		if e.to == mine and r then
			Drive.push(r, e.v, e.secs, e.rush)
		end
	elseif e.e == "go" and e.id == mine then
		local mv = Config.MOVES[e.mv]
		local el = if mv then mv.el else string.sub(e.mv, 6)
		Hud.say(L[el].sign .. " " .. e.name, L[el].light)
		local stroke = string.match(e.mv, "^(%a+)") or ""
		Coach.saw(if stroke == "wall" then STROKE[el] else stroke)
	elseif e.e == "hit" then
		if e.by == mine then
			Hud.number(e.p, tostring(e.n), L[e.el].light, 20 + math.min(16, e.n))
		elseif e.to == mine then
			Hud.struck(math.clamp(e.n / 14, 0.2, 1))
		end
	elseif e.e == "pair" and (e.by == mine or e.to == mine) then
		if e.by == mine then
			Hud.shout(e.name .. "!", Hud.GOLD, 1.1)
			if not Coach.on then
				Hud.say("Swipe down now: " .. e.finish, Hud.PAPER, "", 2.2)
			end
			Coach.paired(e.name)
		end
	elseif e.e == "finish" and e.by == mine then
		Coach.finished()
		Hud.shout(e.name .. "!", Hud.GOLD, 1.2)
	elseif e.e == "great" then
		greatOf[e.id] = e.by
		if e.by == mine then
			Hud.shout(e.name, L[e.el].light, 1.6)
		else
			local r = rootOf(player.Character)
			if r and (r.Position - e.p).Magnitude < 90 then
				Hud.shout(e.name .. "!", L[e.el].light, 1.4)
				Hud.say("Strike them while they lead it", Hud.PAPER, "", 2)
			end
		end
	elseif e.e == "ungreat" then
		greatOf[e.id] = nil
	elseif e.e == "back" and e.id == mine then
		target = nil
		local r = rootOf(player.Character)
		if r then -- this device moves this body, so it says so too, and leaves it be for a moment
			placed = os.clock() + 0.25
			Drive.stop(r)
			r.CFrame = CFrame.lookAt(e.p, e.at)
			r.AssemblyLinearVelocity = Vector3.zero
		end
	end
end
Net.Fx.OnClientEvent:Connect(function(list: { any })
	Look.me = idOf(player.Character)
	Look.happen(list)
end)
Net.Path.OnClientEvent:Connect(Look.path)
Net.Say.OnClientEvent:Connect(function(s: any)
	if s.k == "ko" then
		local mine = Look.me
		if s.id == mine then
			Hud.shout("Knocked out", Color3.fromRGB(255, 150, 140), 1.4)
			Hud.line(if s.by ~= "" then s.by .. " got you" else "You fell", Color3.fromRGB(255, 170, 160))
		elseif s.byId == mine then
			Hud.shout(if s.streak >= 3 then s.streak .. " in a row!" else "Knock-out!", Hud.GOLD, 1.3)
			Hud.line("You knocked out " .. s.who, Hud.GOLD)
			Sound.ui("good")
		else
			Hud.line(if s.by ~= "" then s.by .. " knocked out " .. s.who else s.who .. " fell")
		end
	elseif s.k == "over" then
		Hud.over(s.list, s.win, Look.me)
	elseif s.k == "start" then
		Hud.closeCard()
		if not Coach.on then
			Hud.shout("Fight!", Hud.GOLD)
			Hud.say("First to " .. s.first .. " knock-outs", Hud.PAPER, "", 3)
		end
	end
end)

-- ---------------------------------------------------------------- every frame
pcall(function()
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Health, false)
	StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
end)
local first = true
RunService.RenderStepped:Connect(function(dt)
	for i = #fighters, 1, -1 do
		if not fighters[i].Parent then
			table.remove(fighters, i)
		end
	end
	local char = player.Character
	local mine = rootOf(char)
	Look.me = idOf(char)
	if target and (not target.Parent or not can(target)) then
		target = nil
	end
	local now = os.clock()
	if not target then
		target = pick(nil)
	elseif now > keep and mine then
		-- Somebody much nearer takes over, if you haven't just chosen.
		local other = pick(target)
		local a, b = rootOf(target), rootOf(other)
		if a and b and (b.Position - mine.Position).Magnitude < (a.Position - mine.Position).Magnitude * 0.45 then
			target = other
			keep = now + 1.5
		end
	end
	Input.fighting = target ~= nil
	Cam.target = rootOf(target)
	Cam.wide += ((if Input.great and leads() then 1 else 0) - Cam.wide) * math.min(1, dt * 3)
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local them = rootOf(target)
	if char and hum and mine then
		local held = char:GetAttribute("Held")
		local face = them ~= nil and held ~= "fell" and held ~= "frozen" and not char:GetAttribute("Down")
		hum.AutoRotate = not face
		if face and them and now > placed then
			local to = Vector3.new(them.Position.X - mine.Position.X, 0, them.Position.Z - mine.Position.Z)
			if to.Magnitude > 1.5 then
				local want = CFrame.lookAt(Vector3.zero, to)
				mine.CFrame = CFrame.new(mine.Position) * mine.CFrame.Rotation:Lerp(want, math.min(1, dt * 14)):Orthonormalize()
			end
		end
	end
	if first and char and char:GetAttribute("Fighter") and player:GetAttribute("Taught") ~= nil then
		first = false
		if not player:GetAttribute("Taught") then
			Coach.start()
		end
	end
	Coach.step(dt)
	Hud.step(dt, char, target)
end)
