docker run -v "$PWD:/w" -w /w/cs mcr.microsoft.com/dotnet/sdk:8.0 dotnet run 2>&1 | grep -E 'C#|error|warn|\|' | tail -12
true
