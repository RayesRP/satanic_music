local isOpen = false
local playingState = false

---@return string
local function getPlayerName()
    if NSBridge and NSBridge.GetName then
        local name = NSBridge.GetName()
        if type(name) == 'string' then
            name = name:match('^%s*(.-)%s*$')
            if name and name ~= '' then return name end
        end
    end
    return 'Player'
end

---@param state boolean
local function setOpen(state)
    isOpen = state
    if state then
        SetNuiFocus(true, true)
    else
        SetNuiFocus(false, false)
    end
    SendNUIMessage({
        action = 'setOpen',
        open = state,
        playerName = getPlayerName(),
    })
end

---@param key string
local function onToggleKey(key)
    if key ~= Config.OpenKey then return end
    setOpen(not isOpen)
end

RegisterCommand('+satanic_music_toggle', function()
    onToggleKey(Config.OpenKey)
end, false)

RegisterCommand('-satanic_music_toggle', function() end, false)

RegisterKeyMapping('+satanic_music_toggle', 'satanic_music: Buka/Tutup Player', 'keyboard', Config.OpenKey)

RegisterCommand('music', function()
    setOpen(not isOpen)
end, false)

RegisterNUICallback('closeUI', function(_, cb)
    if isOpen then
        setOpen(false)
    end
    cb('ok')
end)

RegisterNUICallback('nuiReady', function(_, cb)
    SendNUIMessage({
        action = 'setConfig',
        config = {
            playlists = Config.Playlists,
            defaultVolume = Config.DefaultVolume,
            debug = Config.Debug == true,
            playerName = getPlayerName(),
        },
    })
    cb('ok')
end)

---@param event string
---@return table
local function awaitCallback(event, ...)
    local result = lib.callback.await(event, false, ...)
    if type(result) ~= 'table' then
        return { ok = false, error = 'server_error' }
    end
    return result
end

RegisterNUICallback('getPlaylists', function(_, cb)
    local result = awaitCallback('satanic_music:getPlaylists')
    if result.error then
        cb(result)
        return
    end
    cb({ ok = true, playlists = result })
end)

RegisterNUICallback('createPlaylist', function(data, cb)
    local name = type(data) == 'table' and data.name or nil
    local description = type(data) == 'table' and data.description or nil
    local tracks = type(data) == 'table' and data.tracks or nil
    cb(awaitCallback('satanic_music:createPlaylist', name, description, tracks))
end)

RegisterNUICallback('deletePlaylist', function(data, cb)
    local playlistId = type(data) == 'table' and data.id or nil
    cb(awaitCallback('satanic_music:deletePlaylist', playlistId))
end)

RegisterNUICallback('addPlaylistTrack', function(data, cb)
    local playlistId = type(data) == 'table' and data.id or nil
    local track = type(data) == 'table' and data.track or nil
    cb(awaitCallback('satanic_music:addPlaylistTrack', playlistId, track))
end)

RegisterNUICallback('addPlaylistTracks', function(data, cb)
    local playlistId = type(data) == 'table' and data.id or nil
    local tracks = type(data) == 'table' and data.tracks or nil
    cb(awaitCallback('satanic_music:addPlaylistTracks', playlistId, tracks))
end)

RegisterNUICallback('updatePlaylist', function(data, cb)
    local playlistId = type(data) == 'table' and data.id or nil
    local name = type(data) == 'table' and data.name or nil
    local description = type(data) == 'table' and data.description or nil
    cb(awaitCallback('satanic_music:updatePlaylist', playlistId, name, description))
end)

RegisterNUICallback('addFavorite', function(data, cb)
    local track = type(data) == 'table' and data.track or nil
    cb(awaitCallback('satanic_music:addFavorite', track))
end)

RegisterNUICallback('removePlaylistTrack', function(data, cb)
    local playlistId = type(data) == 'table' and data.id or nil
    local videoId = type(data) == 'table' and data.videoId or nil
    cb(awaitCallback('satanic_music:removePlaylistTrack', playlistId, videoId))
end)

---@param data { message: string }
RegisterNUICallback('debugLog', function(data, cb)
    if Config.Debug ~= true then
        cb('ok')
        return
    end
    if type(data) ~= 'table' or type(data.message) ~= 'string' then
        cb('ok')
        return
    end
    print(('[satanic_music] %s'):format(data.message:sub(1, 500)))
    cb('ok')
end)

RegisterNUICallback('playerState', function(data, cb)
    if type(data) == 'table' and type(data.playing) == 'boolean' then
        playingState = data.playing
    end
    cb('ok')
end)

---@return boolean
local function isPlaying()
    return playingState
end

exports('isPlaying', isPlaying)

exports('pause', function()
    SendNUIMessage({ action = 'control', control = 'pause' })
end)

exports('resume', function()
    SendNUIMessage({ action = 'control', control = 'resume' })
end)
