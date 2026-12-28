--!strict
-- A body for whoever is not a player: a hooded Wielder, or the stone one you practise on. Built from plain parts with the joints of an
-- R15 character, so the same poses move it (client/Pose). Nothing here is downloaded.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared.Config)

local Body = {}

type Look = { cloth: Color3, trim: Color3, skin: Color3, legs: Color3, stone: boolean }
local SKINS = { Color3.fromRGB(241, 200, 164), Color3.fromRGB(198, 142, 98), Color3.fromRGB(141, 90, 60), Color3.fromRGB(92, 58, 42) }

local function look(el: string, stone: boolean): Look
	if stone then
		local c = Color3.fromRGB(128, 122, 114)
		return { cloth = c, trim = Color3.fromRGB(96, 214, 190), skin = c:Lerp(Color3.new(0, 0, 0), 0.15), legs = c:Lerp(Color3.new(0, 0, 0), 0.25), stone = true }
	end
	local L = (Config.LOOK :: any)[el]
	return { cloth = (L.dark :: Color3):Lerp(Color3.fromRGB(70, 66, 74), 0.35), trim = L.main, skin = SKINS[math.random(#SKINS)], legs = Color3.fromRGB(58, 52, 56), stone = false }
end

function Body.make(name: string, el: string, at: Vector3, stone: boolean?): Model
	local l = look(el, stone == true)
	local model = Instance.new("Model")
	model.Name = name
	local spot: { [string]: Vector3 } = {}
	local by: { [string]: BasePart } = {}
	local function part(n: string, size: Vector3, p: Vector3, color: Color3, material: Enum.Material?): BasePart
		local x = Instance.new("Part")
		x.Name = n
		x.Size = size
		x.CFrame = CFrame.new(at + p)
		x.Color = color
		x.Material = material or (if l.stone then Enum.Material.Slate else Enum.Material.Fabric)
		x.TopSurface = Enum.SurfaceType.Smooth
		x.BottomSurface = Enum.SurfaceType.Smooth
		x.CanCollide = n == "UpperTorso" or n == "Head"
		x.CanTouch = false
		x.Massless = n ~= "HumanoidRootPart"
		x.Parent = model
		spot[n], by[n] = p, x
		return x
	end
	local function joint(n: string, a: string, b: string, p: Vector3)
		local m = Instance.new("Motor6D")
		m.Name = n
		m.Part0, m.Part1 = by[a], by[b]
		m.C0, m.C1 = CFrame.new(p - spot[a]), CFrame.new(p - spot[b])
		m.Parent = by[b]
	end
	-- Something worn: it goes where `to` goes.
	local function wear(n: string, to: string, size: Vector3, p: Vector3, color: Color3, material: Enum.Material?, turn: CFrame?)
		local x = part(n, size, p, color, material)
		x.CanCollide = false
		x.CFrame = CFrame.new(at + p) * (turn or CFrame.identity)
		local w = Instance.new("Weld")
		w.Part0, w.Part1 = by[to], x
		w.C0 = CFrame.new(p - spot[to]) * (turn or CFrame.identity)
		w.Parent = x
	end
	local root = part("HumanoidRootPart", Vector3.new(2, 2, 1), Vector3.zero, l.cloth)
	root.Transparency = 1
	root.CanCollide = false
	part("LowerTorso", Vector3.new(1.8, 0.5, 1), Vector3.new(0, -0.8, 0), l.cloth)
	part("UpperTorso", Vector3.new(2, 1.6, 1.05), Vector3.new(0, 0.2, 0), l.cloth)
	part("Head", Vector3.new(1.15, 1.2, 1.15), Vector3.new(0, 1.6, 0), l.skin, if l.stone then Enum.Material.Slate else Enum.Material.SmoothPlastic)
	joint("Root", "HumanoidRootPart", "LowerTorso", Vector3.new(0, -1, 0))
	joint("Waist", "LowerTorso", "UpperTorso", Vector3.new(0, -0.6, 0))
	joint("Neck", "UpperTorso", "Head", Vector3.new(0, 1, 0))
	for side, x in { Left = -1, Right = 1 } :: { [string]: number } do
		part(side .. "UpperArm", Vector3.new(0.9, 1, 0.9), Vector3.new(1.45 * x, 0.5, 0), l.cloth)
		part(side .. "LowerArm", Vector3.new(0.8, 0.8, 0.8), Vector3.new(1.45 * x, -0.4, 0), l.skin)
		part(side .. "Hand", Vector3.new(0.7, 0.4, 0.7), Vector3.new(1.45 * x, -0.95, 0), l.skin)
		part(side .. "UpperLeg", Vector3.new(0.9, 1.1, 0.9), Vector3.new(0.5 * x, -1.5, 0), l.legs)
		part(side .. "LowerLeg", Vector3.new(0.85, 0.8, 0.85), Vector3.new(0.5 * x, -2.4, 0), l.legs)
		part(side .. "Foot", Vector3.new(0.95, 0.3, 1.2), Vector3.new(0.5 * x, -2.85, -0.1), l.legs:Lerp(Color3.new(0, 0, 0), 0.3))
		joint(side .. "Shoulder", "UpperTorso", side .. "UpperArm", Vector3.new(1.2 * x, 0.8, 0))
		joint(side .. "Elbow", side .. "UpperArm", side .. "LowerArm", Vector3.new(1.45 * x, 0, 0))
		joint(side .. "Wrist", side .. "LowerArm", side .. "Hand", Vector3.new(1.45 * x, -0.8, 0))
		joint(side .. "Hip", "LowerTorso", side .. "UpperLeg", Vector3.new(0.5 * x, -1, 0))
		joint(side .. "Knee", side .. "UpperLeg", side .. "LowerLeg", Vector3.new(0.5 * x, -2, 0))
		joint(side .. "Ankle", side .. "LowerLeg", side .. "Foot", Vector3.new(0.5 * x, -2.75, 0))
		wear(side .. "Band", side .. "LowerArm", Vector3.new(0.92, 0.22, 0.92), Vector3.new(1.45 * x, -0.62, 0), l.trim, Enum.Material.Neon)
		wear(side .. "Eye", "Head", Vector3.new(0.2, 0.26, 0.08), Vector3.new(0.27 * x, 1.66, -0.58), if l.stone then l.trim else Color3.fromRGB(28, 24, 30), if l.stone then Enum.Material.Neon else Enum.Material.SmoothPlastic)
	end
	wear("Belt", "LowerTorso", Vector3.new(1.95, 0.24, 1.14), Vector3.new(0, -0.6, 0), l.trim)
	if l.stone then
		wear("Rune", "UpperTorso", Vector3.new(0.6, 0.6, 0.08), Vector3.new(0, 0.3, -0.54), l.trim, Enum.Material.Neon, CFrame.Angles(0, 0, math.pi / 4))
	else
		wear("Hood", "Head", Vector3.new(1.4, 1.1, 1.1), Vector3.new(0, 1.85, 0.22), l.cloth)
		wear("Peak", "Head", Vector3.new(1.42, 0.3, 0.5), Vector3.new(0, 2.28, -0.42), l.cloth, nil, CFrame.Angles(-0.25, 0, 0))
		wear("Clasp", "UpperTorso", Vector3.new(0.4, 0.4, 0.1), Vector3.new(0, 0.75, -0.56), l.trim, Enum.Material.Neon, CFrame.Angles(0, 0, math.pi / 4))
		wear("Cloak", "UpperTorso", Vector3.new(2.1, 2.9, 0.14), Vector3.new(0, -0.45, 0.72), l.cloth:Lerp(l.trim, 0.18), nil, CFrame.Angles(0.12, 0, 0))
		wear("Skirt", "LowerTorso", Vector3.new(1.95, 0.9, 1.1), Vector3.new(0, -1.25, 0), l.cloth)
	end
	local hum = Instance.new("Humanoid")
	hum.RigType = Enum.HumanoidRigType.R15
	hum.HipHeight = 2
	hum.RequiresNeck = false
	hum.BreakJointsOnDeath = false
	hum.Parent = model
	model.PrimaryPart = root
	model:SetAttribute("Built", true) -- nobody animates this one but us
	return model
end

return Body
