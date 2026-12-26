## Calls fcn on a text, or on every text of a cell array
function result = arab_each (caller, text, fcn)
  if (ischar (text) && (isempty (text) || rows (text) == 1))
    result = fcn (text);
  elseif (iscellstr (text))
    result = cellfun (fcn, text, "UniformOutput", false);
  else
    error ("%s: TEXT must be a string or a cell array of strings", caller);
  endif
endfunction
