--!strict
-- The few lines between server and players. The server makes them; players wait for them.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local folder: Folder
if RunService:IsServer() then
	folder = Instance.new("Folder")
	folder.Name = "Lines"
	for _, name in { "Cast", "Fx", "Say" } do
		local e = Instance.new("RemoteEvent")
		e.Name = name
		e.Parent = folder
	end
	for _, name in { "Lead", "Path" } do
		local e = Instance.new("UnreliableRemoteEvent")
		e.Name = name
		e.Parent = folder
	end
	folder.Parent = ReplicatedStorage
else
	folder = ReplicatedStorage:WaitForChild("Lines") :: Folder
end

return {
	Cast = (folder:WaitForChild("Cast") :: any) :: RemoteEvent, -- player: (stroke, stance, side, swing, target id) or ("great" | "drop" | "done")
	Lead = (folder:WaitForChild("Lead") :: any) :: UnreliableRemoteEvent, -- player: where the thumb leads, x and y from -1 to 1
	Fx = (folder:WaitForChild("Fx") :: any) :: RemoteEvent, -- server: a list of what happened this step
	Path = (folder:WaitForChild("Path") :: any) :: UnreliableRemoteEvent, -- server: { id, x, y, z, ... } of everything in flight
	Say = (folder:WaitForChild("Say") :: any) :: RemoteEvent, -- server: the round, scores and notices
}
