# Random Meet - Quick Start Script for Windows
# This script will help you set up and run the project

Write-Host "====================================" -ForegroundColor Cyan
Write-Host "  Random Meet - Quick Start Setup  " -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# Check if Node.js is installed
Write-Host "Checking Node.js installation..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js is installed: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "✗ Node.js is not installed!" -ForegroundColor Red
    Write-Host "Please install Node.js from https://nodejs.org/" -ForegroundColor Red
    exit 1
}

# Check if Redis is running
Write-Host ""
Write-Host "Checking Redis..." -ForegroundColor Yellow
try {
    redis-cli ping | Out-Null
    Write-Host "✓ Redis is running" -ForegroundColor Green
} catch {
    Write-Host "✗ Redis is not running!" -ForegroundColor Red
    Write-Host "Please start Redis server or install it:" -ForegroundColor Yellow
    Write-Host "  Windows: choco install redis-64" -ForegroundColor Yellow
    Write-Host "  Then run: redis-server" -ForegroundColor Yellow
    
    $continue = Read-Host "Continue anyway? (y/n)"
    if ($continue -ne "y") {
        exit 1
    }
}

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "  Installing Dependencies          " -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

# Install server dependencies
Write-Host ""
Write-Host "Installing server dependencies..." -ForegroundColor Yellow
Set-Location server
if (Test-Path "package.json") {
    npm install
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Server dependencies installed" -ForegroundColor Green
    } else {
        Write-Host "✗ Failed to install server dependencies" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "✗ server/package.json not found!" -ForegroundColor Red
    exit 1
}

# Install client dependencies
Set-Location ../client
Write-Host ""
Write-Host "Installing client dependencies..." -ForegroundColor Yellow
if (Test-Path "package.json") {
    npm install
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✓ Client dependencies installed" -ForegroundColor Green
    } else {
        Write-Host "✗ Failed to install client dependencies" -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "✗ client/package.json not found!" -ForegroundColor Red
    exit 1
}

Set-Location ..

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "  Environment Setup                " -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

# Check for server .env
Write-Host ""
if (!(Test-Path "server/.env")) {
    Write-Host "⚠ server/.env not found!" -ForegroundColor Yellow
    Write-Host "Creating from .env.example..." -ForegroundColor Yellow
    Copy-Item "server/.env.example" "server/.env"
    Write-Host ""
    Write-Host "⚠ IMPORTANT: Please edit server/.env with your credentials:" -ForegroundColor Red
    Write-Host "  - SUPABASE_URL" -ForegroundColor Yellow
    Write-Host "  - SUPABASE_ANON_KEY" -ForegroundColor Yellow
    Write-Host "  - SUPABASE_SERVICE_ROLE_KEY" -ForegroundColor Yellow
    Write-Host "  - JWT_SECRET (generate a random 32+ character string)" -ForegroundColor Yellow
    Write-Host ""
    
    $editNow = Read-Host "Open .env file now? (y/n)"
    if ($editNow -eq "y") {
        notepad "server/.env"
    }
} else {
    Write-Host "✓ server/.env exists" -ForegroundColor Green
}

# Check for client .env
Write-Host ""
if (!(Test-Path "client/.env")) {
    Write-Host "⚠ client/.env not found!" -ForegroundColor Yellow
    Write-Host "Creating from .env.example..." -ForegroundColor Yellow
    Copy-Item "client/.env.example" "client/.env"
    Write-Host ""
    Write-Host "⚠ IMPORTANT: Please edit client/.env with your credentials:" -ForegroundColor Red
    Write-Host "  - VITE_SUPABASE_URL" -ForegroundColor Yellow
    Write-Host "  - VITE_SUPABASE_ANON_KEY" -ForegroundColor Yellow
    Write-Host ""
    
    $editNow = Read-Host "Open .env file now? (y/n)"
    if ($editNow -eq "y") {
        notepad "client/.env"
    }
} else {
    Write-Host "✓ client/.env exists" -ForegroundColor Green
}

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "  Setup Complete!                  " -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Set up your Supabase database:" -ForegroundColor White
Write-Host "   - Run the SQL script in server/database/schema.sql" -ForegroundColor Gray
Write-Host ""
Write-Host "2. Start the backend server:" -ForegroundColor White
Write-Host "   cd server" -ForegroundColor Gray
Write-Host "   npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Start the frontend (in a new terminal):" -ForegroundColor White
Write-Host "   cd client" -ForegroundColor Gray
Write-Host "   npm run dev" -ForegroundColor Gray
Write-Host ""
Write-Host "4. Open your browser to http://localhost:5173" -ForegroundColor White
Write-Host ""
Write-Host "For detailed instructions, see setup.md" -ForegroundColor Cyan
Write-Host ""

$startNow = Read-Host "Start the development servers now? (y/n)"
if ($startNow -eq "y") {
    Write-Host ""
    Write-Host "Starting servers..." -ForegroundColor Yellow
    Write-Host "Backend will run on http://localhost:5000" -ForegroundColor Cyan
    Write-Host "Frontend will run on http://localhost:5173" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Press Ctrl+C to stop the servers" -ForegroundColor Yellow
    Write-Host ""
    
    # Start backend in a new window
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD\server'; npm run dev"
    
    # Wait a bit for backend to start
    Start-Sleep -Seconds 3
    
    # Start frontend in a new window
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$PWD\client'; npm run dev"
    
    # Wait a bit more
    Start-Sleep -Seconds 5
    
    # Open browser
    Start-Process "http://localhost:5173"
    
    Write-Host "✓ Development servers started!" -ForegroundColor Green
    Write-Host "Check the new terminal windows for server logs" -ForegroundColor Yellow
}
