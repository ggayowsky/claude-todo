FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY Todo.sln ./
COPY Todo.Api/Todo.Api.csproj Todo.Api/
COPY Todo.Tests/Todo.Tests.csproj Todo.Tests/
RUN dotnet restore Todo.Api/Todo.Api.csproj
COPY . .
RUN dotnet publish Todo.Api/Todo.Api.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish ./
RUN mkdir -p /data
ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["dotnet", "Todo.Api.dll"]
