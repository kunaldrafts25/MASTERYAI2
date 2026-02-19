document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    let state = {
        teams: [],
        currentTurnTeamId: null,
        selectedGameId: null,
        selectedCategory: null, // New: To store 'bollywood' or 'hollywood'
        currentTask: null,
        timeLeft: 60,
        hotStreak: 0,
        animationInterval: null,
        timerInterval: null,
        usedGames: {}, 
    };

    // --- Game Data ---
    const GAME_RULES = {
        "0": "A random dare will appear. You must complete the challenge before the timer runs out to win the point!",
        "1": "Act out the movie title shown on screen without speaking. Your team must guess the movie to score.",
        "2": "Guess the movie title based on the emoji clues. After your team guesses, reveal the answer and score accordingly."
    };
    const POINTS_RULES = { "0": 30, "1": 20, "2": 10 };

    // --- Element Selectors ---
    const lobbyView = document.getElementById('lobby-view');
    const gameView = document.getElementById('game-view');
    const startBtn = document.getElementById('start-challenge-btn');
    const gameCards = document.querySelectorAll('.game-card');
    const addTeamBtn = document.getElementById('add-team-btn');
    const newTeamInput = document.getElementById('new-team-name');
    const leaderboardDiv = document.getElementById('leaderboard');
    const turnIndicatorDiv = document.getElementById('current-turn-indicator');
    const emojiCategorySelectionDiv = document.getElementById('emoji-category-selection');

    // --- Sound Effects ---
    const sounds = {
        click: document.getElementById('sound-click'),
        success: document.getElementById('sound-success'),
        fail: document.getElementById('sound-fail'),
    };
    const playSound = (sound) => sounds[sound]?.play();

    // --- API Calls ---
    const api = {
        getTeams: async () => await(await fetch('/api/teams')).json(),
        addTeam: async (name) => await fetch('/api/teams', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }),
        updateScore: async (teamId, score) => await fetch(`/api/teams/${teamId}/score`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ score }) }),
        getTask: async (gameId, teamId, category) => { // Pass category
            const response = await fetch('/api/task', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game_id: gameId, team_id: teamId, category: category }),
            });
            return await response.json();
        }
    };

    // --- UI Rendering ---
    const renderLeaderboard = () => {
        const currentScroll = leaderboardDiv.scrollTop;
        leaderboardDiv.innerHTML = '';
        state.teams.forEach(team => {
            const teamDiv = document.createElement('div');
            teamDiv.className = 'team';
            if (team.id === state.currentTurnTeamId) teamDiv.classList.add('selected-team');
            teamDiv.innerHTML = `<span>${team.name}</span><span class="score">${team.score}</span>`;
            teamDiv.onclick = () => {
                playSound('click');
                state.currentTurnTeamId = team.id;
                renderLeaderboard();
                renderTurnIndicator();
                startBtn.disabled = false;
                startBtn.textContent = `🚀 Start Challenge for ${team.name}`;
            };
            leaderboardDiv.appendChild(teamDiv);
        });
        leaderboardDiv.scrollTop = currentScroll;
    };

    const renderTurnIndicator = () => {
        if (state.currentTurnTeamId) {
            const currentTeam = state.teams.find(t => t.id === state.currentTurnTeamId);
            turnIndicatorDiv.innerHTML = `<p>Current Turn:</p><h3>${currentTeam.name}</h3>`;
            turnIndicatorDiv.classList.add('active');
        } else {
            turnIndicatorDiv.innerHTML = '<h3>Select a team to play</h3>';
            turnIndicatorDiv.classList.remove('active');
        }
    };

    const renderTask = (data) => {
        const taskContainer = document.getElementById('task-container');
        taskContainer.innerHTML = ''; 
        const taskCard = document.createElement('div');
        taskCard.className = 'task-card';
        let html = '';
        switch(data.type) {
            case 'Dare': html = `<p>${data.task}</p>`; break;
            case 'Dumb Charades': html = `<p>Act out: <strong>${data.task}</strong></p>`; break;
            case 'Emoji Movies':
                html = `<div style="font-size: 4rem;">${data.task.emoji}</div><button id="reveal-movie-answer-btn" class="reveal-btn">Reveal Answer</button>`;
                break;
        }
        taskCard.innerHTML = html;
        taskContainer.appendChild(taskCard);
        if (data.type === 'Emoji Movies') document.getElementById('reveal-movie-answer-btn').onclick = handleMovieReveal;
    };
    
    // --- Rules Modal ---
    const showRulesModal = (gameId) => {
        const game = GAMES[gameId];
        const rules = GAME_RULES[gameId];
        const modalOverlay = document.createElement('div');
        modalOverlay.className = 'modal-overlay';
        const modalContent = document.createElement('div');
        modalContent.className = 'modal-content';
        modalContent.innerHTML = `<h2>${game.emoji} ${game.name} Rules</h2><p>${rules}</p><p><strong>Points: ${POINTS_RULES[gameId]}</strong></p><button id="modal-start-btn">Start Game!</button>`;
        modalOverlay.appendChild(modalContent);
        document.body.appendChild(modalOverlay);
        document.getElementById('modal-start-btn').onclick = () => {
            playSound('click');
            document.body.removeChild(modalOverlay);
            enterGameView();
        };
    };

    // --- Game Flow & Animation ---
    const startShuffleAnimation = (isReshuffle = false) => {
        playSound('click');
        emojiCategorySelectionDiv.classList.add('hidden'); // Hide category selection
        const teamId = state.currentTurnTeamId;
        if (isReshuffle) {
            const team = state.teams.find(t => t.id === teamId);
            if(team.score >= 5) {
                team.score -= 5;
                api.updateScore(team.id, team.score);
                updateAndRenderTeams();
            } else {
                alert("Not enough points to re-shuffle!");
                return;
            }
        }
        startBtn.style.display = 'none';
        document.getElementById('play-button-container').classList.add('hidden');
        let teamUsedGames = state.usedGames[teamId] || [];
        let availableGames = Object.keys(GAMES).filter(id => !teamUsedGames.includes(id));
        if (availableGames.length === 0) {
            teamUsedGames = [];
            state.usedGames[teamId] = [];
            availableGames.push(...Object.keys(GAMES));
        }
        state.animationInterval = setInterval(() => {
            gameCards.forEach(card => card.classList.remove('highlight', 'selected'));
            const randomId = availableGames[Math.floor(Math.random() * availableGames.length)];
            gameCards[parseInt(randomId, 10)].classList.add('highlight');
        }, 120);

        setTimeout(() => {
            clearInterval(state.animationInterval);
            const finalGameId = availableGames[Math.floor(Math.random() * availableGames.length)];
            state.selectedGameId = finalGameId;
            gameCards.forEach(card => card.classList.remove('highlight'));
            const selectedCard = gameCards[parseInt(finalGameId, 10)];
            selectedCard.classList.add('selected');
            
            if (!state.usedGames[teamId]) state.usedGames[teamId] = [];
            state.usedGames[teamId].push(state.selectedGameId);

            // If Emoji Movies, show category selection instead of play button
            if (state.selectedGameId === "2") {
                emojiCategorySelectionDiv.classList.remove('hidden');
            } else {
                const playButtonContainer = document.getElementById('play-button-container');
                playButtonContainer.innerHTML = `<p id="selection-text">🎯 ${GAMES[state.selectedGameId].name} selected!</p><div class="play-options"><button id="play-game-btn">🎮 Play Game</button><button id="reshuffle-btn">🎲 Re-shuffle (-5 pts)</button></div>`;
                playButtonContainer.classList.remove('hidden');
                document.getElementById('play-game-btn').onclick = () => { playSound('click'); showRulesModal(state.selectedGameId); };
                document.getElementById('reshuffle-btn').onclick = () => startShuffleAnimation(true);
            }
        }, 3000);
    };

    const enterGameView = async () => {
        lobbyView.classList.add('hidden');
        gameView.classList.remove('hidden');
        state.currentTask = await api.getTask(state.selectedGameId, state.currentTurnTeamId, state.selectedCategory);
        renderTask(state.currentTask);
        const categoryText = state.selectedCategory ? ` (${state.selectedCategory.charAt(0).toUpperCase() + state.selectedCategory.slice(1)})` : '';
        document.getElementById('game-title').textContent = `${GAMES[state.selectedGameId].emoji} ${GAMES[state.selectedGameId].name}${categoryText}`;
        resetAndStartTimer(60);
        updateGameControls();
    };
    
    const handleMovieReveal = () => {
        playSound('click');
        const answer = state.currentTask.task.answer;
        const taskContainer = document.getElementById('task-container');
        taskContainer.innerHTML = `<div class="answer-card"><h3>The movie was:</h3><p>${answer}</p></div>`;
        updateGameControls({ isMovieRevealed: true });
    };

    const handleSuccess = async () => {
        playSound('success');
        state.hotStreak++;
        let points = POINTS_RULES[state.selectedGameId] || 0;
        if (state.hotStreak > 0 && state.hotStreak % 3 === 0) {
            points += 1;
            document.getElementById('hot-streak-indicator').textContent = `🔥 HOT STREAK! +1 BONUS POINT!`;
            document.getElementById('hot-streak-indicator').classList.remove('hidden');
        } else {
            document.getElementById('hot-streak-indicator').classList.add('hidden');
        }
        const team = state.teams.find(t => t.id === state.currentTurnTeamId);
        team.score += points;
        await api.updateScore(team.id, team.score);
        await updateAndRenderTeams();
        handleNextTask();
    };
    
    const handleFailure = () => { playSound('fail'); state.hotStreak = 0; handleNextTask(); };

    const handleNextTask = async () => {
        playSound('click');
        state.currentTask = await api.getTask(state.selectedGameId, state.currentTurnTeamId, state.selectedCategory);
        renderTask(state.currentTask);
        updateGameControls();
    };
    
    const goBackToLobby = () => {
        clearInterval(state.timerInterval);
        gameView.classList.add('hidden');
        lobbyView.classList.remove('hidden');
        startBtn.style.display = 'block';
        document.getElementById('play-button-container').classList.add('hidden');
        emojiCategorySelectionDiv.classList.add('hidden');
        gameCards.forEach(card => card.classList.remove('selected'));
        state.hotStreak = 0;
        state.selectedCategory = null;
    };
    
    const endTurn = () => {
        goBackToLobby();
        const currentIndex = state.teams.findIndex(t => t.id === state.currentTurnTeamId);
        state.currentTurnTeamId = state.teams[(currentIndex + 1) % state.teams.length]?.id || null;
        renderTurnIndicator();
        startBtn.disabled = true;
        startBtn.textContent = '🚀 Select a Team to Start';
    };

    const resetAndStartTimer = (duration) => {
        clearInterval(state.timerInterval);
        state.timeLeft = duration;
        const timerEl = document.getElementById('timer');
        state.timerInterval = setInterval(() => {
            state.timeLeft--;
            const minutes = Math.floor(state.timeLeft / 60).toString().padStart(2, '0');
            const seconds = (state.timeLeft % 60).toString().padStart(2, '0');
            timerEl.textContent = `${minutes}:${seconds}`;
            timerEl.style.color = state.timeLeft <= 10 ? '#dc3545' : '#333';
            if (state.timeLeft <= 0) {
                clearInterval(state.timerInterval);
                timerEl.textContent = "Time's Up!";
                playSound('fail');
                setTimeout(endTurn, 2000);
            }
        }, 1000);
    };
    
    const updateGameControls = (options = {}) => {
        const { isMovieRevealed = false } = options;
        const gameControls = document.getElementById('game-controls');
        gameControls.innerHTML = '';

        if (state.selectedGameId === "2" && isMovieRevealed) {
            const successBtn = document.createElement('button');
            successBtn.id = 'success-btn'; successBtn.textContent = '✅ Correct!'; successBtn.onclick = handleSuccess;
            const failBtn = document.createElement('button');
            failBtn.id = 'fail-btn'; failBtn.textContent = '❌ Incorrect'; failBtn.onclick = handleFailure;
            gameControls.appendChild(successBtn); gameControls.appendChild(failBtn);
        } else {
            const successBtn = document.createElement('button');
            successBtn.id = 'success-btn'; successBtn.textContent = '✅ Success!'; successBtn.onclick = handleSuccess;
            const failBtn = document.createElement('button');
            failBtn.id = 'fail-btn'; failBtn.textContent = '❌ Fail'; failBtn.onclick = handleFailure;
            const quitBtn = document.createElement('button');
            quitBtn.id = 'quit-btn'; quitBtn.textContent = '🛑 End Turn'; quitBtn.onclick = endTurn;
            if (state.selectedGameId !== "2") {
                gameControls.appendChild(successBtn); gameControls.appendChild(failBtn);
            }
            gameControls.appendChild(quitBtn);
        }
    };

    // --- Initialization ---
    const initializeApp = async () => {
        const style = document.createElement('style');
        style.textContent = `#emoji-category-selection { margin-top: 1rem; } .category-btn { margin: 0 0.5rem; background-color: #ff8c00; } .modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.7); display: flex; justify-content: center; align-items: center; z-index: 1000; } .modal-content { background: white; padding: 2rem 3rem; border-radius: 15px; text-align: center; max-width: 500px; box-shadow: 0 5px 20px rgba(0,0,0,0.3); animation: zoomIn 0.3s; } @keyframes zoomIn { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } } .modal-content h2 { margin-top: 0; font-family: 'Montserrat', sans-serif; } .modal-content p { font-size: 1.1rem; line-height: 1.6; } #task-container { min-height: 200px; display: flex; align-items: center; justify-content: center; } .task-card { background: #fff; border: 2px solid #eee; padding: 2rem; border-radius: 15px; width: 100%; animation: popIn 0.4s ease-out; } @keyframes popIn { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } } #success-btn { background-color: var(--success-color); } #fail-btn { background-color: var(--danger-color); } #quit-btn { background-color: #6c757d; } .reveal-btn { padding: 0.8rem 1.5rem; font-size: 1rem; margin-top: 1.5rem; background-color: #ffc107; } .answer-card { background: #e8f5e9; border: 2px solid #28a745; padding: 1.5rem; border-radius: 10px; margin-top: 1.5rem; animation: popIn 0.4s ease-out; } .answer-card h3 { margin: 0 0 0.5rem 0; color: #155724; } .answer-card p { font-size: 1.8rem; font-weight: bold; margin: 0; } .play-options { display: flex; justify-content: center; gap: 1rem; margin-top: 1rem; } #reshuffle-btn { background-color: #ff8c00; }`;
        document.head.appendChild(style);
        
        startBtn.addEventListener('click', () => startShuffleAnimation(false));
        addTeamBtn.addEventListener('click', async () => {
            playSound('click');
            const name = newTeamInput.value.trim();
            if (name) {
                await api.addTeam(name);
                newTeamInput.value = '';
                await updateAndRenderTeams();
            }
        });

        // Add event listeners for new category buttons
        document.querySelectorAll('.category-btn').forEach(button => {
            button.addEventListener('click', () => {
                playSound('click');
                state.selectedCategory = button.dataset.category;
                emojiCategorySelectionDiv.classList.add('hidden');
                showRulesModal(state.selectedGameId);
            });
        });

        await updateAndRenderTeams();
        renderTurnIndicator();
    };

    const updateAndRenderTeams = async () => {
        state.teams = await api.getTeams();
        renderLeaderboard();
        state.teams.forEach(team => {
            if (!state.usedGames[team.id]) state.usedGames[team.id] = [];
        });
    };
    
    const GAMES = {
        "0": {"name": "Dare", "emoji": "🎯"}, 
        "1": {"name": "Dumb Charades", "emoji": "🎭"},
        "2": {"name": "Emoji Movies", "emoji": "🎬"}
    };

    initializeApp();
});