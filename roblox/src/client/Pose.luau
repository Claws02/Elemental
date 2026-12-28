--!strict
-- Every body's part in its moves: gathering, letting go, falling, walking. No uploaded animations: the joints are turned from here, after
-- Roblox's own have played, which is what Motor6D.Transform is for. Avatars may be joined with AnimationConstraints instead; both have it.
local RunService = game:GetService("RunService")

local Pose = {}
local A = CFrame.Angles
local function d(x: number, y: number?, z: number?): CFrame
	return A(math.rad(x), math.rad(y or 0), math.rad(z or 0))
end
type Set = { [string]: CFrame }

-- +x lifts a limb forward. z spreads: + to the body's right.
local WIND: { [string]: (number) -> Set } = {
	tap = function()
		return { Waist = d(0, -38), RightShoulder = d(-35, 0, 30), RightElbow = d(95), LeftShoulder = d(70, 0, -10), LeftElbow = d(20) }
	end,
	up = function()
		return { Waist = d(-26), RightShoulder = d(38, 0, 14), LeftShoulder = d(38, 0, -14), RightElbow = d(20), LeftElbow = d(20), RightHip = d(32), LeftHip = d(32), RightKnee = d(-50), LeftKnee = d(-50), Root = CFrame.new(0, -0.45, 0) }
	end,
	side = function(s)
		return { Waist = d(-6, s * 52), RightShoulder = d(62, 0, 20 * s), LeftShoulder = d(62, 0, 20 * s), RightElbow = d(45), LeftElbow = d(45) }
	end,
	circle = function(s)
		return { Waist = d(0, s * 40), RightShoulder = d(20, 0, 95), LeftShoulder = d(20, 0, -95), RightElbow = d(18), LeftElbow = d(18) }
	end,
	down = function()
		return { Waist = d(16), RightShoulder = d(172, 0, 10), LeftShoulder = d(172, 0, -10), RightElbow = d(14), LeftElbow = d(14) }
	end,
}
local LET: { [string]: (number) -> Set } = {
	tap = function()
		return { Waist = d(-8, 34), RightShoulder = d(94), RightElbow = d(0), LeftShoulder = d(-30, 0, -20), LeftElbow = d(70) }
	end,
	up = function()
		return { Waist = d(12), RightShoulder = d(160, 0, 14), LeftShoulder = d(160, 0, -14), RightElbow = d(10), LeftElbow = d(10) }
	end,
	side = function(s)
		return { Waist = d(-4, -s * 58), RightShoulder = d(86, 0, -24 * s), LeftShoulder = d(86, 0, -24 * s), RightElbow = d(6), LeftElbow = d(6) }
	end,
	circle = function(s)
		return { Waist = d(-6, -s * 50), RightShoulder = d(84, 0, 60), LeftShoulder = d(84, 0, -60), RightElbow = d(10), LeftElbow = d(10) }
	end,
	down = function()
		return { Waist = d(-38), RightShoulder = d(52, 0, 8), LeftShoulder = d(52, 0, -8), RightElbow = d(0), LeftElbow = d(0), RightHip = d(26), LeftHip = d(26), RightKnee = d(-36), LeftKnee = d(-36), Root = CFrame.new(0, -0.3, 0) }
	end,
	rush = function()
		return { Waist = d(-30), RightShoulder = d(-52, 0, 16), LeftShoulder = d(-52, 0, -16), RightHip = d(48), LeftHip = d(-34), RightKnee = d(-60), LeftKnee = d(-20) }
	end,
	great = function(s)
		return { Waist = d(8, s * 12), RightShoulder = d(150, 0, 26), LeftShoulder = d(150, 0, -26), RightElbow = d(24), LeftElbow = d(24) }
	end,
}
local DOWN: Set = { Root = CFrame.new(0, -2.1, 0.4) * d(88), RightShoulder = d(30, 0, 70), LeftShoulder = d(30, 0, -70), RightHip = d(12, 0, 8), LeftHip = d(4, 0, -8), RightKnee = d(-14) }
local HURT: Set = { Waist = d(18), Neck = d(12), RightShoulder = d(24, 0, 34), LeftShoulder = d(24, 0, -34) }
local JOINTS = { "Root", "Waist", "Neck", "RightShoulder", "LeftShoulder", "RightElbow", "LeftElbow", "RightHip", "LeftHip", "RightKnee", "LeftKnee" }

type Rig = { model: Model, root: BasePart, joints: { [string]: any }, built: boolean, want: Set, now: Set, k: { [string]: number }, till: number, rate: number, walk: number, look: number, hurt: number }
local rigs: { [Model]: Rig } = {}
local clock = 0

function Pose.add(model: Model)
	local root = model:WaitForChild("HumanoidRootPart", 10)
	if not root or not root:IsA("BasePart") or rigs[model] then
		return
	end
	local joints: { [string]: any } = {}
	for _, x in model:GetDescendants() do
		if (x:IsA("Motor6D") or x:IsA("AnimationConstraint")) and table.find(JOINTS, x.Name) then
			joints[x.Name] = x
		end
	end
	rigs[model] = { model = model, root = root, joints = joints, built = model:GetAttribute("Built") == true, want = {}, now = {}, k = {}, till = 0, rate = 14, walk = math.random() * 6, look = 0, hurt = 0 }
end
function Pose.remove(model: Model)
	rigs[model] = nil
end
local function set(model: Model, s: Set, secs: number, rate: number)
	local r = rigs[model]
	if r then
		r.want, r.till, r.rate = s, clock + secs, rate
	end
end
function Pose.wind(model: Model, stroke: string, side: number, secs: number)
	local f = WIND[stroke]
	if f then
		set(model, f(if side < 0 then -1 else 1), secs + 0.5, 2.6 / math.max(secs, 0.08))
	end
end
function Pose.let(model: Model, stroke: string, side: number, secs: number?)
	local f = LET[stroke]
	if f then
		set(model, f(if side < 0 then -1 else 1), secs or 0.3, 26)
	end
end
function Pose.hurt(model: Model)
	local r = rigs[model]
	if r then
		r.hurt = clock + 0.16
	end
end

local function step(dt: number)
	clock += dt
	for model, r in rigs do
		if not model.Parent then
			rigs[model] = nil
			continue
		end
		local held = model:GetAttribute("Held")
		if held == "frozen" and r.built then
			continue -- as they were when it took them
		end
		local want: Set = if clock < r.till then r.want else {}
		local rate = if clock < r.till then r.rate else 9
		if model:GetAttribute("Down") or held == "fell" then
			want, rate = DOWN, 15
		elseif clock < r.hurt or held == "stun" then
			want, rate = HURT, 24
		end
		local v = r.root.AssemblyLinearVelocity
		local speed = Vector3.new(v.X, 0, v.Z).Magnitude
		r.walk += dt * (3 + speed * 0.42)
		for name, j in r.joints do
			local goal = want[name]
			local w = r.k[name] or 0
			local rest: CFrame = CFrame.identity
			if r.built then -- a Wielder of ours walks by the same hand
				local pace = math.min(1, speed / 14)
				local s = math.sin(r.walk) * pace
				if name == "RightShoulder" then
					rest = d(s * 42, 0, 6)
				elseif name == "LeftShoulder" then
					rest = d(-s * 42, 0, -6)
				elseif name == "RightHip" then
					rest = d(-s * 40)
				elseif name == "LeftHip" then
					rest = d(s * 40)
				elseif name == "RightKnee" then
					rest = d(-math.max(0, math.cos(r.walk)) * 52 * pace)
				elseif name == "LeftKnee" then
					rest = d(-math.max(0, -math.cos(r.walk)) * 52 * pace)
				elseif name == "RightElbow" or name == "LeftElbow" then
					rest = d(22 * pace + 6)
				elseif name == "Waist" then
					rest = d(-7 * pace + math.sin(clock * 1.7 + r.walk * 0.01) * 1.5)
				elseif name == "Root" then
					rest = CFrame.new(0, math.abs(math.cos(r.walk)) * 0.14 * pace, 0)
				end
			elseif goal or w > 0.01 then
				rest = j.Transform :: CFrame -- what Roblox's own animation has just set
			end
			if goal then
				local from: CFrame = if w > 0.01 then r.now[name] or rest else rest
				r.now[name] = from:Lerp(goal, math.min(1, rate * dt)):Orthonormalize()
				w = math.min(1, w + dt * rate)
			else
				w = math.max(0, w - dt * 8)
			end
			r.k[name] = w
			if r.built or goal or w > 0.01 then
				j.Transform = if w > 0.01 and r.now[name] then rest:Lerp(r.now[name], w) else rest
			end
		end
	end
end
RunService.PreSimulation:Connect(step)

return Pose
