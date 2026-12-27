# On a real backend: add names, wait for the registries, read the list and the warnings.
call() { npx convex run "$@" 2>&1; }
call domains:add '{"team":"nile","name":"https://www.wikipedia.org/wiki/Egypt"}'
call domains:add '{"team":"nile","name":"convex.dev"}'
call domains:add '{"team":"nile","name":"example.eg"}'
call domains:add '{"team":"nile","name":"bbc.co.uk"}'
call domains:add '{"team":"nile","name":"this-name-is-surely-free-20261227.com"}'
call domains:add '{"team":"nile","name":"not a name"}' | tail -4
sleep 15
call domains:list '{"team":"nile"}'
call domains:warnings '{"team":"nile"}'
call domains:remove '{"team":"nile","name":"example.eg"}'
call domains:list '{"team":"other"}'
