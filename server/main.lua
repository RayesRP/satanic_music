---@param value any
---@return boolean
local function validVideoId(value)
    return type(value) == 'string' and #value == 11 and value:match('^[%w_%-]+$') ~= nil
end

---@param value any
---@param maxChars number
---@return string|nil
local function capText(value, maxChars)
    if type(value) ~= 'string' then return nil end
    value = value:match('^%s*(.-)%s*$')
    if not value or value == '' then return nil end
    local length = utf8.len(value)
    if not length then return nil end
    if length > maxChars then
        local endByte = utf8.offset(value, maxChars + 1)
        if not endByte then return nil end
        value = value:sub(1, endByte - 1)
    end
    return value
end

---@param value any
---@return number|nil
local function parseId(value)
    local id = tonumber(value)
    if not id or id <= 0 then return nil end
    return math.floor(id)
end

---@param raw string|nil
---@return table[]
local function decodeTracks(raw)
    local decoded = json.decode(raw or '[]')
    if type(decoded) ~= 'table' then return {} end
    local tracks = {}
    for _, item in ipairs(decoded) do
        if type(item) == 'table' and validVideoId(item.id) then
            tracks[#tracks + 1] = {
                id = item.id,
                title = capText(item.title, 150) or 'YouTube Video',
                artist = capText(item.artist, 100) or 'YouTube',
                duration = type(item.duration) == 'number' and math.max(0, math.floor(item.duration)) or 0,
            }
        end
    end
    return tracks
end

---@param row table
---@return table
local function toClient(row)
    local tracks = decodeTracks(row.tracks)
    local description = type(row.description) == 'string' and row.description or ''
    if description == '' then
        description = ('%d lagu'):format(#tracks)
    end
    return {
        id = 'user-' .. tostring(row.id),
        dbId = tonumber(row.id),
        name = row.name,
        description = description,
        custom = true,
        favorite = row.is_favorite == 1 or row.is_favorite == true,
        tracks = tracks,
    }
end

---@param source number
---@return string|nil
local function getIdentifier(source)
    if not source or source <= 0 then return nil end
    local identifier = exports.ns_bridge:GetIdentifier(source)
    if type(identifier) ~= 'string' or identifier == '' then return nil end
    return identifier
end

---@param identifier string
---@param dbId number
---@return table|nil
local function readPlaylist(identifier, dbId)
    return MySQL.single.await(
        ('SELECT id, name, description, tracks, is_favorite FROM `%s` WHERE id = ? AND identifier = ? LIMIT 1'):format(Config.DatabaseTable),
        { dbId, identifier }
    )
end

---@param identifier string
---@return table|nil
local function readFavorite(identifier)
    return MySQL.single.await(
        ('SELECT id, name, description, tracks, is_favorite FROM `%s` WHERE identifier = ? AND is_favorite = 1 ORDER BY id ASC LIMIT 1'):format(Config.DatabaseTable),
        { identifier }
    )
end

---@param track any
---@return table|nil
local function normalizeTrack(track)
    if type(track) ~= 'table' or not validVideoId(track.id) then return nil end
    return {
        id = track.id,
        title = capText(track.title, 150) or 'YouTube Video',
        artist = capText(track.artist, 100) or 'YouTube',
        duration = type(track.duration) == 'number' and math.max(0, math.floor(track.duration)) or 0,
    }
end

MySQL.ready(function()
    MySQL.query.await(([[
        CREATE TABLE IF NOT EXISTS `%s` (
            `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
            `identifier` VARCHAR(100) NOT NULL,
            `name` VARCHAR(60) NOT NULL,
            `description` VARCHAR(120) NOT NULL DEFAULT '',
            `tracks` LONGTEXT NOT NULL,
            `is_favorite` TINYINT(1) NOT NULL DEFAULT 0,
            `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (`id`),
            KEY `idx_identifier` (`identifier`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ]]):format(Config.DatabaseTable))

    local columns = MySQL.query.await(('SHOW COLUMNS FROM `%s`'):format(Config.DatabaseTable))

    local hasDescription = false
    local hasFavorite = false
    for _, column in ipairs(columns or {}) do
        if column.Field == 'description' then hasDescription = true end
        if column.Field == 'is_favorite' then hasFavorite = true end
    end
    if not hasDescription then
        MySQL.query.await(
            ("ALTER TABLE `%s` ADD COLUMN `description` VARCHAR(120) NOT NULL DEFAULT '' AFTER `name`"):format(Config.DatabaseTable)
        )
    end
    if not hasFavorite then
        MySQL.query.await(
            ("ALTER TABLE `%s` ADD COLUMN `is_favorite` TINYINT(1) NOT NULL DEFAULT 0 AFTER `description`"):format(Config.DatabaseTable)
        )
    end
end)

lib.callback.register('satanic_music:getPlaylists', function(source)
    local identifier = getIdentifier(source)
    if not identifier then return {} end
    local rows = MySQL.query.await(('SELECT id, name, description, tracks, is_favorite FROM `%s` WHERE identifier = ? ORDER BY id ASC'):format(Config.DatabaseTable), { identifier })
    local playlists = {}
    for _, row in ipairs(rows or {}) do
        playlists[#playlists + 1] = toClient(row)
    end
    return playlists
end)

lib.callback.register('satanic_music:createPlaylist', function(source, name, description, tracks)
    local identifier = getIdentifier(source)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    local cleanName = capText(name, 40)
    if not cleanName then return { ok = false, error = 'invalid_name' } end
    local cleanDescription = capText(description, 120) or ''
    local playlistTracks = {}
    if tracks ~= nil then
        if type(tracks) ~= 'table' then return { ok = false, error = 'invalid_track' } end
        if #tracks > Config.MaxTracks then return { ok = false, error = 'track_limit' } end
        local seen = {}
        for _, raw in ipairs(tracks) do
            local track = normalizeTrack(raw)
            if not track then return { ok = false, error = 'invalid_track' } end
            if seen[track.id] then return { ok = false, error = 'duplicate_track' } end
            seen[track.id] = true
            playlistTracks[#playlistTracks + 1] = track
        end
    end
    local encodedTracks = #playlistTracks > 0 and json.encode(playlistTracks) or '[]'
    local count = tonumber(MySQL.scalar.await(('SELECT COUNT(*) FROM `%s` WHERE identifier = ?'):format(Config.DatabaseTable), { identifier })) or 0
    if count >= Config.MaxPlaylists then return { ok = false, error = 'limit_reached' } end
    local id = MySQL.insert.await(('INSERT INTO `%s` (identifier, name, description, tracks) VALUES (?, ?, ?, ?)'):format(Config.DatabaseTable), { identifier, cleanName, cleanDescription, encodedTracks })
    if not id or id == 0 then return { ok = false, error = 'db_error' } end
    return { ok = true, playlist = toClient({ id = id, name = cleanName, description = cleanDescription, tracks = encodedTracks }) }
end)

lib.callback.register('satanic_music:updatePlaylist', function(source, playlistId, name, description)
    local identifier = getIdentifier(source)
    local dbId = parseId(playlistId)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not dbId then return { ok = false, error = 'invalid_playlist' } end
    local cleanName = capText(name, 40)
    if not cleanName then return { ok = false, error = 'invalid_name' } end
    local cleanDescription = capText(description, 120) or ''
    local row = readPlaylist(identifier, dbId)
    if not row then return { ok = false, error = 'invalid_playlist' } end
    if row.is_favorite == 1 or row.is_favorite == true then
        return { ok = false, error = 'favorite_locked' }
    end
    local affected = MySQL.update.await(('UPDATE `%s` SET name = ?, description = ? WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { cleanName, cleanDescription, dbId, identifier })
    if not affected then return { ok = false, error = 'db_error' } end
    return {
        ok = true,
        playlist = toClient({
            id = row.id,
            name = cleanName,
            description = cleanDescription,
            tracks = row.tracks,
            is_favorite = row.is_favorite,
        }),
    }
end)

lib.callback.register('satanic_music:deletePlaylist', function(source, playlistId)
    local identifier = getIdentifier(source)
    local dbId = parseId(playlistId)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not dbId then return { ok = false, error = 'invalid_playlist' } end
    local affected = MySQL.update.await(('DELETE FROM `%s` WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { dbId, identifier })
    if (tonumber(affected) or 0) == 0 then return { ok = false, error = 'invalid_playlist' } end
    return { ok = true }
end)

lib.callback.register('satanic_music:addPlaylistTrack', function(source, playlistId, trackData)
    local identifier = getIdentifier(source)
    local dbId = parseId(playlistId)
    local track = normalizeTrack(trackData)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not dbId then return { ok = false, error = 'invalid_playlist' } end
    if not track then return { ok = false, error = 'invalid_track' } end
    local row = readPlaylist(identifier, dbId)
    if not row then return { ok = false, error = 'invalid_playlist' } end
    local tracks = decodeTracks(row.tracks)
    if #tracks >= Config.MaxTracks then return { ok = false, error = 'track_limit' } end
    for _, existing in ipairs(tracks) do
        if existing.id == track.id then return { ok = false, error = 'duplicate_track' } end
    end
    tracks[#tracks + 1] = track
    local encoded = json.encode(tracks)
    local affected = MySQL.update.await(('UPDATE `%s` SET name = ?, tracks = ? WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { row.name, encoded, dbId, identifier })
    if not affected or (tonumber(affected) or 0) == 0 then return { ok = false, error = 'db_error' } end
    return {
        ok = true,
        playlist = toClient({
            id = row.id,
            name = row.name,
            description = row.description,
            tracks = encoded,
            is_favorite = row.is_favorite,
        }),
    }
end)

lib.callback.register('satanic_music:addPlaylistTracks', function(source, playlistId, tracksData)
    local identifier = getIdentifier(source)
    local dbId = parseId(playlistId)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not dbId then return { ok = false, error = 'invalid_playlist' } end
    if type(tracksData) ~= 'table' or #tracksData == 0 then return { ok = false, error = 'invalid_track' } end
    local row = readPlaylist(identifier, dbId)
    if not row then return { ok = false, error = 'invalid_playlist' } end
    local tracks = decodeTracks(row.tracks)
    if #tracks >= Config.MaxTracks then return { ok = false, error = 'track_limit' } end
    local seen = {}
    for _, existing in ipairs(tracks) do
        seen[existing.id] = true
    end
    local added = 0
    for _, raw in ipairs(tracksData) do
        local track = normalizeTrack(raw)
        if track and not seen[track.id] and #tracks < Config.MaxTracks then
            seen[track.id] = true
            tracks[#tracks + 1] = track
            added = added + 1
        end
    end
    if added == 0 then return { ok = false, error = 'duplicate_track' } end
    local encoded = json.encode(tracks)
    local affected = MySQL.update.await(('UPDATE `%s` SET name = ?, tracks = ? WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { row.name, encoded, dbId, identifier })
    if not affected or (tonumber(affected) or 0) == 0 then return { ok = false, error = 'db_error' } end
    return {
        ok = true,
        added = added,
        playlist = toClient({
            id = row.id,
            name = row.name,
            description = row.description,
            tracks = encoded,
            is_favorite = row.is_favorite,
        }),
    }
end)

lib.callback.register('satanic_music:addFavorite', function(source, trackData)
    local identifier = getIdentifier(source)
    local track = normalizeTrack(trackData)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not track then return { ok = false, error = 'invalid_track' } end
    local row = readFavorite(identifier)
    if row then
        local tracks = decodeTracks(row.tracks)
        for _, existing in ipairs(tracks) do
            if existing.id == track.id then return { ok = false, error = 'duplicate_track' } end
        end
        if #tracks >= Config.MaxTracks then return { ok = false, error = 'track_limit' } end
        tracks[#tracks + 1] = track
        local encoded = json.encode(tracks)
        local affected = MySQL.update.await(('UPDATE `%s` SET name = ?, tracks = ? WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { row.name, encoded, row.id, identifier })
        if not affected or (tonumber(affected) or 0) == 0 then return { ok = false, error = 'db_error' } end
        return {
            ok = true,
            playlist = toClient({
                id = row.id,
                name = row.name,
                description = row.description,
                tracks = encoded,
                is_favorite = 1,
            }),
        }
    end

    local count = tonumber(MySQL.scalar.await(('SELECT COUNT(*) FROM `%s` WHERE identifier = ?'):format(Config.DatabaseTable), { identifier })) or 0
    if count >= Config.MaxPlaylists then return { ok = false, error = 'limit_reached' } end
    local encoded = json.encode({ track })
    local id = MySQL.insert.await(
        ('INSERT INTO `%s` (identifier, name, description, tracks, is_favorite) VALUES (?, ?, ?, ?, 1)'):format(Config.DatabaseTable),
        { identifier, Config.FavoriteName, Config.FavoriteDescription, encoded }
    )
    if not id or id == 0 then return { ok = false, error = 'db_error' } end
    return {
        ok = true,
        playlist = toClient({
            id = id,
            name = Config.FavoriteName,
            description = Config.FavoriteDescription,
            tracks = encoded,
            is_favorite = 1,
        }),
    }
end)

lib.callback.register('satanic_music:removePlaylistTrack', function(source, playlistId, videoId)
    local identifier = getIdentifier(source)
    local dbId = parseId(playlistId)
    if not identifier then return { ok = false, error = 'unauthorized' } end
    if not dbId then return { ok = false, error = 'invalid_playlist' } end
    if not validVideoId(videoId) then return { ok = false, error = 'invalid_track' } end
    local row = readPlaylist(identifier, dbId)
    if not row then return { ok = false, error = 'invalid_playlist' } end
    local tracks = decodeTracks(row.tracks)
    local kept = {}
    local removed = false
    for _, item in ipairs(tracks) do
        if item.id ~= videoId then
            kept[#kept + 1] = item
        else
            removed = true
        end
    end
    if not removed then return { ok = false, error = 'track_not_found' } end
    if #kept == 0 and row.is_favorite == 1 then
        local deleted = MySQL.update.await(('DELETE FROM `%s` WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { dbId, identifier })
        if not deleted or (tonumber(deleted) or 0) == 0 then return { ok = false, error = 'db_error' } end
        return { ok = true, deleted = true }
    end
    local encoded = json.encode(kept)
    local affected = MySQL.update.await(('UPDATE `%s` SET name = ?, tracks = ? WHERE id = ? AND identifier = ?'):format(Config.DatabaseTable), { row.name, encoded, dbId, identifier })
    if not affected or (tonumber(affected) or 0) == 0 then return { ok = false, error = 'db_error' } end
    return {
        ok = true,
        playlist = toClient({
            id = row.id,
            name = row.name,
            description = row.description,
            tracks = encoded,
            is_favorite = row.is_favorite,
        }),
    }
end)
