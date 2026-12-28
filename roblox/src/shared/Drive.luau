--!strict
-- Moves a body the way a blow or a rush would. Whoever owns the body runs this: a player's own device, or the server for a bot.
local RunService = game:GetService("RunService")

local Drive = {}
local going: { [BasePart]: { v: Vector3, t: number, secs: number, first: boolean, ease: boolean } } = {}

-- `rush`: keeps its speed to the end. Otherwise it dies away, as a shove does.
function Drive.push(root: BasePart, v: Vector3, secs: number, rush: boolean?)
	local model = root.Parent
	local hum = model and model:FindFirstChildOfClass("Humanoid")
	-- Off the ground a little first: feet on the floor hold a body back.
	if v.Y == 0 then
		v += Vector3.new(0, if rush then 22 else 12, 0)
	end
	if hum and v.Y > 10 then
		hum:ChangeState(Enum.HumanoidStateType.Freefall)
	end
	going[root] = { v = v, t = 0, secs = secs, first = true, ease = not rush }
end
function Drive.stop(root: BasePart)
	going[root] = nil
end
function Drive.busy(root: BasePart): boolean
	return going[root] ~= nil
end

RunService.Heartbeat:Connect(function(dt)
	for root, g in going do
		g.t += dt
		if not root.Parent or g.t >= g.secs then
			going[root] = nil
			continue
		end
		local k = if g.ease then 1 - g.t / g.secs else 1
		local now = root.AssemblyLinearVelocity
		root.AssemblyLinearVelocity = Vector3.new(g.v.X * k, if g.first and g.v.Y ~= 0 then g.v.Y else now.Y, g.v.Z * k)
		g.first = false
	end
end)

return Drive
