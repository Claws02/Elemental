--!strict
-- Sounds. Roblox only plays sounds that are stored with it. Until ELEMENTAL's own are uploaded (docs/LIMITS.md, 2), these are ones that ship
-- inside the Roblox app, pitched to suit. One that is missing is silent, and nothing else changes. To use your own, put its rbxassetid here.
local SoundService = game:GetService("SoundService")
local Workspace = game:GetService("Workspace")

local Sound = {}
Sound.on = true
local LIST: { [string]: { id: string, vol: number, rate: number } } = {
	gather = { id = "rbxasset://sounds/swoosh.wav", vol = 0.25, rate = 0.6 },
	flame = { id = "rbxasset://sounds/Rocket whoosh 01.wav", vol = 0.35, rate = 1.5 },
	rock = { id = "rbxasset://sounds/collide.wav", vol = 0.6, rate = 0.55 },
	splash = { id = "rbxasset://sounds/impact_water.mp3", vol = 0.45, rate = 1.1 },
	wind = { id = "rbxasset://sounds/swoosh.wav", vol = 0.5, rate = 0.8 },
	boom = { id = "rbxasset://sounds/impact_explosion_03.mp3", vol = 0.5, rate = 1 },
	clash = { id = "rbxasset://sounds/collide.wav", vol = 0.5, rate = 1.2 },
	hit = { id = "rbxasset://sounds/collide.wav", vol = 0.45, rate = 0.9 },
	ice = { id = "rbxasset://sounds/electronicpingshort.wav", vol = 0.35, rate = 1.7 },
	pair = { id = "rbxasset://sounds/electronicpingshort.wav", vol = 0.5, rate = 0.8 },
	ko = { id = "rbxasset://sounds/impact_explosion_03.mp3", vol = 0.45, rate = 1.6 },
	great = { id = "rbxasset://sounds/impact_explosion_03.mp3", vol = 0.7, rate = 0.45 },
	tick = { id = "rbxasset://sounds/clickfast.wav", vol = 0.4, rate = 1 },
	good = { id = "rbxasset://sounds/electronicpingshort.wav", vol = 0.45, rate = 1.25 },
}
-- Twelve voices, taken in turn: a busy fight never makes more.
local voices: { { at: Attachment, s: Sound } } = {}
local host = Workspace.Terrain
for i = 1, 12 do
	local at = Instance.new("Attachment")
	at.Name = "Voice"
	at.Parent = host
	local s = Instance.new("Sound")
	s.RollOffMode = Enum.RollOffMode.InverseTapered
	s.RollOffMinDistance = 14
	s.RollOffMaxDistance = 170
	s.Parent = at
	voices[i] = { at = at, s = s }
end
local turn = 0
function Sound.play(name: string, p: Vector3, k: number?, rate: number?)
	local d = LIST[name]
	if not Sound.on or not d then
		return
	end
	turn = turn % #voices + 1
	local v = voices[turn]
	v.at.WorldPosition = p
	v.s.SoundId = d.id
	v.s.Volume = d.vol * (k or 1)
	v.s.PlaybackSpeed = d.rate * (rate or 1) * (0.94 + math.random() * 0.12)
	v.s:Play()
end
local flat: { [string]: Sound } = {}
function Sound.ui(name: string)
	local d = LIST[name]
	if not Sound.on or not d then
		return
	end
	local s = flat[name]
	if not s then
		s = Instance.new("Sound")
		s.SoundId, s.Volume, s.PlaybackSpeed = d.id, d.vol, d.rate
		s.Parent = SoundService
		flat[name] = s
	end
	s:Play()
end

return Sound
