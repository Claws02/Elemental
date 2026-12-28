--!strict
-- The camera. In a fight it stands behind you and keeps whoever you face ahead, so the right thumb is free to move the elements.
-- With nobody to face, it is Roblox's own.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Cam = {}
Cam.target = nil :: BasePart?
Cam.wide = 0 -- a great move takes it further off
Cam.shaking = true
local shake, kick = 0, 0
local held = false
local at, look = Vector3.zero, Vector3.zero
local player = Players.LocalPlayer
local clock = 0

function Cam.shake(k: number)
	if Cam.shaking and not GuiService.ReducedMotionEnabled then
		shake = math.min(1.2, math.max(shake, k))
		kick = math.min(1, kick + k * 0.5)
	end
end
local function flat(v: Vector3): Vector3
	local f = Vector3.new(v.X, 0, v.Z)
	return if f.Magnitude > 0.05 then f.Unit else Vector3.new(0, 0, -1)
end

local faded: { [BasePart]: number } = {}
local stones = RaycastParams.new()
stones.FilterType = Enum.RaycastFilterType.Include
stones.FilterDescendantsInstances = { workspace:WaitForChild("Arena") }

RunService:BindToRenderStep("ElementalCam", Enum.RenderPriority.Camera.Value + 1, function(dt)
	clock += dt
	for part, till in faded do
		if clock > till then
			part.LocalTransparencyModifier = 0
			faded[part] = nil
		end
	end
	local camera = workspace.CurrentCamera
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local target = Cam.target
	if not camera or not root or not root:IsA("BasePart") or not target or not target.Parent then
		if held and camera then
			held = false
			camera.CameraType = Enum.CameraType.Custom
			camera.FieldOfView = 70
		end
		return
	end
	if not held then
		held = true
		at, look = camera.CFrame.Position, camera.CFrame.Position + camera.CFrame.LookVector * 20
		camera.CameraType = Enum.CameraType.Scriptable
	end
	local view = camera.ViewportSize
	local upright = math.clamp((1.15 - view.X / math.max(1, view.Y)) / 0.55, 0, 1) -- a phone held upright sees less to the sides
	local me, them = root.Position, target.Position
	local to = Vector3.new(them.X - me.X, 0, them.Z - me.Z)
	local far = to.Magnitude
	local dir = flat(to)
	local right = Vector3.new(-dir.Z, 0, dir.X)
	local dist = 15 + upright * 6 + Cam.wide * 12 + math.clamp((far - 30) / 40, 0, 1) * 3
	local high = 6.4 + upright * 3.2 + Cam.wide * 7 + math.clamp((16 - far) / 16, 0, 1) * 3
	local wantAt = Vector3.new(me.X, math.max(me.Y, 3), me.Z) - dir * dist + right * 2.6 * (1 - upright) + Vector3.new(0, high, 0)
	-- A stone between you and the camera is seen through, not climbed over.
	local eye = Vector3.new(me.X, math.max(me.Y, 3) + 2.5, me.Z)
	for _, from in { eye, at } do -- its near side, and the camera inside it
		local hit = workspace:Raycast(from, (if from == eye then at else eye) - from, stones)
		if hit then
			local part = hit.Instance :: BasePart
			part.LocalTransparencyModifier = 0.8
			faded[part] = clock + 0.25
		end
	end
	local mid = me:Lerp(them, math.clamp(0.42 + far / 260, 0.42, 0.62))
	local wantLook = Vector3.new(mid.X, 2.6 + (me.Y + them.Y - 6) * 0.25 + Cam.wide * 5, mid.Z)
	local k = 1 - math.exp(-dt * 7)
	at = at:Lerp(wantAt, k)
	look = look:Lerp(wantLook, 1 - math.exp(-dt * 9))
	shake = math.max(0, shake - dt * 2.6)
	kick = math.max(0, kick - dt * 4)
	local j = shake * shake * 0.9
	local off = Vector3.new(math.noise(clock * 17, 1) * j, math.noise(clock * 19, 5) * j, 0)
	camera.CFrame = CFrame.lookAt(at, look) * CFrame.new(off)
	camera.FieldOfView = 66 + upright * 8 + Cam.wide * 8 - kick * 3
end)

-- Screen → which way that is on the ground, for whoever moves with it.
function Cam.ahead(): Vector3
	local camera = workspace.CurrentCamera
	return flat(camera.CFrame.LookVector)
end

return Cam
