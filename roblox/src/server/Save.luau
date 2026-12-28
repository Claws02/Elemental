--!strict
-- What a player keeps: how much they have done with each element, and their rounds. If Roblox's store can't be reached they play as
-- somebody new, and nothing of theirs is written over.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage:WaitForChild("Shared").Config)

export type Kept = { v: number, xp: number, kos: number, wins: number, best: number, taught: boolean, els: { [string]: number } }
local Save = {}
local data: { [Player]: Kept } = {}
local loaded: { [Player]: boolean } = {}
local dirty: { [Player]: boolean } = {}
local store: DataStore? = nil
pcall(function()
	store = DataStoreService:GetDataStore(Config.SaveName)
end)

local function fresh(): Kept
	return { v = 1, xp = 0, kos = 0, wins = 0, best = 0, taught = false, els = { fire = 0, earth = 0, water = 0, air = 0 } }
end
local function number(x: any): number
	return if type(x) == "number" and x == x and x >= 0 then math.floor(x) else 0
end
-- Whatever comes back is read a field at a time, so an old or odd record can't break anything.
local function read(raw: any): Kept
	local k = fresh()
	if type(raw) == "table" then
		k.xp, k.kos, k.wins, k.best, k.taught = number(raw.xp), number(raw.kos), number(raw.wins), number(raw.best), raw.taught == true
		for el in k.els do
			k.els[el] = if type(raw.els) == "table" then number(raw.els[el]) else 0
		end
	end
	return k
end

function Save.load(player: Player): Kept
	local k = fresh()
	local s = store
	if s then
		for try = 1, 3 do
			local ok, raw = pcall(function()
				return s:GetAsync("p" .. player.UserId)
			end)
			if ok then
				k = read(raw)
				loaded[player] = true
				break
			end
			task.wait(try)
		end
	end
	data[player] = k
	return k
end
function Save.of(player: Player): Kept?
	return data[player]
end
function Save.touch(player: Player)
	dirty[player] = true
end
function Save.write(player: Player)
	local k, s = data[player], store
	if not k or not s or not loaded[player] or not dirty[player] then
		return
	end
	dirty[player] = nil
	local ok = pcall(function()
		s:UpdateAsync("p" .. player.UserId, function(old)
			local was = read(old)
			-- Two servers at once: whichever has done more is kept.
			return if was.xp > k.xp then was else k
		end)
	end)
	if not ok then
		dirty[player] = true
	end
end
function Save.drop(player: Player)
	Save.write(player)
	data[player], loaded[player], dirty[player] = nil, nil, nil
end

-- Main calls this once. Loading this script starts nothing, so a tool can open it to check it and be done.
function Save.keep()
	task.spawn(function()
		while true do
			task.wait(90)
			for _, p in Players:GetPlayers() do
				task.spawn(Save.write, p)
			end
		end
	end)
	game:BindToClose(function()
		for _, p in Players:GetPlayers() do
			task.spawn(Save.write, p)
		end
		task.wait(2)
	end)
end

return Save
