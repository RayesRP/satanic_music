fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'satanic_music'
version '1.0.0'
author 'Satanic'

shared_scripts {
    '@ox_lib/init.lua',
    'config.lua',
}

client_scripts {
    '@ns_bridge/init.lua',
    'client/main.lua',
}

server_scripts {
    '@oxmysql/lib/MySQL.lua',
    'server/main.lua',
}

ui_page 'web/index.html'

files {
    'web/**',
}

dependencies {
    'ox_lib',
    'oxmysql',
    'ns_bridge',
}
