--!strict
-- The land round the arena: grass, hills and a lake, made of Roblox's own terrain when the server starts. The arena itself is ordinary
-- parts in the place file (tools/arena.py), so it can be seen and moved in the editor.
local terrain = workspace.Terrain
local rng = Random.new(11)
local M = Enum.Material

terrain:FillCylinder(CFrame.new(0, -9, 0), 16, 330, M.Grass) -- the plain, its top just under the arena floor
for i = 1, 30 do
	local a = i / 30 * math.pi * 2 + rng:NextNumber(-0.06, 0.06)
	local gate = math.abs(math.atan2(math.sin(a - math.pi / 2), math.cos(a - math.pi / 2))) -- how far round from the way in
	local low = math.clamp(gate / 0.5, 0.25, 1) -- the hills open behind you
	local r = rng:NextNumber(200, 250)
	local size = rng:NextNumber(34, 58) * low
	terrain:FillBall(Vector3.new(math.cos(a) * r, -size * 0.35, math.sin(a) * r), size, if i % 3 == 0 then M.Rock else M.Grass)
end
for i = 1, 16 do -- a second row, higher, of bare stone
	local a = i / 16 * math.pi * 2 + 0.2
	local size = rng:NextNumber(52, 84)
	terrain:FillBall(Vector3.new(math.cos(a) * 315, -size * 0.2, math.sin(a) * 315), size, if i % 2 == 0 then M.Rock else M.Slate)
end
-- The lake lies to the west, where the sun goes down.
terrain:FillBall(Vector3.new(-150, 4, -40), 30, M.Air)
terrain:FillCylinder(CFrame.new(-150, -6, -40), 8, 30, M.Water)

return {}
