from flask import Flask, render_template, jsonify, request
from flask_sqlalchemy import SQLAlchemy
import os
import random

# --- APP & DATABASE SETUP ---
app = Flask(__name__)
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'leaderboard.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# --- DATABASE MODEL ---
class Team(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    score = db.Column(db.Integer, default=0)

    def __repr__(self):
        return f'<Team {self.name}>'

# --- GAME DATA ---
DARE_TASKS = [
    "Go to the stall, stay in Statue in a dramatic,cinematic style", "Take a handshake from someone and don't let go of their hand for 15-20 seconds.",
    "Talk in a weird accent for a minute", "Call a random contact and sing \"Twinkle Twinkle Little Star\"",
    "Grab a club member (or a pen to use as a mic), find a stranger, and start an interview. Ask them a question, but just as they're about to answer, interrupt yourself with a new, even more ridiculous question.",
    "Find two strangers and introduce them to each other, making them shake hands.", "Get a high-five from five different people you don't know.",
    "Challenge a stranger of the opposite gender to a staring contest.", "Spin around 10 times and then try to walk in a straight line.",
    "Do 10 jumping jacks while singing a song.", "Do the moonwalk for 10 seconds.", "Flap your arms and make chicken noises for 10 seconds.",
    "Do a silly walk from one end of the stall to the other.", "Find someone wearing a specific color (e.g., green) and give them a compliment",
    "Call your mom or dad and tell them \"I love you\" out of the blue", "Take a group selfie with at least three random people.",
    "Say the tongue twister 'Kaccha papad, pakka papad' 7-8 times without getting stuck.", "Send a voice note of yourself singing to your last text contact.",
    "Do 10 pushups while making animal noises.", "Start a conversation with a stranger, and in the middle of it, dramatically declare, \"I can't do this anymore!\" and then slowly moonwalk away without breaking eye contact."
]
CHARADES_TASKS = [
    "Sholay", "Dangal", "Lagaan", "3 Idiots", "Dhoom", "Bajrangi Bhaijaan", "Gully Boy", "Zindagi Na Milegi Dobara", "Taare Zameen Par",
    "Kabhi Khushi Kabhie Gham...", "Dilwale Dulhania Le Jayenge", "Ghajini", "PK", "Barfi!", "My Name Is Khan", "Chennai Express",
    "Sultan", "Queen", "Andaz Apna Apna", "Hum Aapke Hain Koun..!", "Chak De! India", "Don", "Uri: The Surgical Strike", "Gadar: Ek Prem Katha",
    "Dil Chahta Hai", "Yeh Jawaani Hai Deewani", "Jab We Met", "Hera Pheri", "Munna Bhai M.B.B.S.", "Pyaar Ka Punchnama", "Bhaag Milkha Bhaag",
    "A Wednesday!", "Kahaani", "Bhool Bhulaiyaa", "Anand", "Golmaal", "Ek Tha Tiger", "Dabangg", "Singham", "Veer-Zaara", "Sanam Teri Kasam",
    "Rang De Basanti", "Devdas", "Main Hoon Na", "Kal Ho Naa Ho", "Om Shanti Om", "Stree", "Hindi Medium", "Badhaai Ho", "Padman"
]
BOLLYWOOD_EMOJI_MOVIES = {
    "👨‍👩‍👧‍👦➡️🇮🇳🏠": "Kabhi Khushi Kabhie Gham...", "❤️👫🏃": "Dilwale Dulhania Le Jayenge", "🇮🇳🏏🇬🇧": "Lagaan", "👨‍🎓📚💡": "3 Idiots",
    "👨‍👧‍👧🤼‍♀️": "Dangal", "🐵🙏👦": "Bajrangi Bhaijaan", "👰➡️🇫🇷": "Queen", "👨‍🎤🎤🏙️": "Gully Boy", "🧑‍🤝‍🧑🚗🇪🇸": "Zindagi Na Milegi Dobara",
    "🔫🐎🤠": "Sholay", "👻➡️💍": "Bhool Bhulaiyaa", "✈️➡️👳‍♂️": "My Name Is Khan", "👳‍♂️🦁": "Sardar Uddham", "🚂➡️🇮🇳❤️": "Chennai Express",
    "👨‍🏫➡️🎤": "Hichki", "👨‍✈️❤️👰": "Sanam Teri Kasam", "🔫🕵️‍♂️🔪": "Don", "😊": "Anand", "🦸‍♂️➡️⚠️": "Ghatak", "👩‍🎤➡️🎤": "Rockstar",
    "👨‍👦‍👦🥊": "Sultan", "👑⚔️": "Padmavati", "💑➡️🌃": "Dil Chahta Hai", "🤵🕵️‍♂️💼": "Detective Byomkesh Bakshy!", "🤵👰➡️🏠": "Badrinath Ki Dulhania",
    "👩‍👩‍👦‍👦🫂": "Dostana", "👻🪄💃": "Stree", "✨➡️🏡": "Taare Zameen Par", "👩‍❤️‍💋‍👨➡️🏡": "Jab We Met", "👩‍❤️‍💋‍👨➡️✈️": "Yeh Jawaani Hai Deewani",
    "✏️🕉️➡️🏢": "Hindi Medium", "🗡️": "Talvar", "⭕💰😂": "Golmaal", "😇🪄": "Pari", "👨‍👧‍👦💞👊": "Pyaar Ka Punchnama", "🫀📊": "Dhadkan",
    "👽🙏➡️❓": "PK", "🔪🔫🇮🇳": "Gangs of Wasseypur", "🤫❤️🐻": "Barfi!", "💔➡️🍷": "Devdas", "✨🎤🎬❤️": "Om Shanti Om",
    "👯‍♂️😂💰": "Andaz Apna Apna", "🙏👨‍⚕️": "Lage Raho Munna Bhai", "🇮🇳🧑‍🤝‍🧑➡️🔫": "Rang De Basanti", "🏑➡️🇮🇳🏆": "Chak De! India",
    "❤️🇮🇳➡️🇵🇰": "Veer-Zaara", "☎️💣🗓️": "A Wednesday!", "👨‍👩‍👧‍👦➡️🕵️‍♂️": "Drishyam", "🤰➡️🕵️‍♀️": "Kahaani", "🇮🇳⚔️➡️🇵🇰": "Uri: The Surgical Strike",
    "🇵🇰➡️🇮🇳❤️": "Gadar: Ek Prem Katha", "👨‍👩‍👧‍👦🚢": "Dil Dhadakne Do", "🏎️➡️🔪": "Race", "🎸🎤❤️💔": "Aashiqui 2", "🦁👮‍♂️💥": "Singham",
    "🏃‍♂️🇮🇳🥇": "Bhaag Milkha Bhaag", "🚽➡️❤️": "Toilet: Ek Prem Katha", "🩸➡️🇮🇳": "Padman", "👨‍👦‍👦👽": "Koi... Mil Gaya"
}
HOLLYWOOD_EMOJI_MOVIES = {
    "🚢🧊➡️🌊": "Titanic", "🦈➡️🌊": "Jaws", "🦖🦕🏝️": "Jurassic Park", "🤵🔫💃🕺": "Pulp Fiction", "🏃‍♂️📦🍫": "Forrest Gump", "🦁👑": "The Lion King",
    "🏡👦😱": "Home Alone", "🔫🤖🕶️": "The Matrix", "🌌⚔️💫": "Star Wars", "🦸‍♂️🦇➡️📈": "The Dark Knight Rises", "👨‍🚀🌍🌳": "Avatar",
    "👩‍👩‍👦‍👦👬🧑‍🤝‍🧑": "The Hangover", "📓": "The Notebook", "👨‍🚀🌌🚀👽": "Interstellar", "👨‍🏫➡️🔬": "The Imitation Game", "🕵️‍♂️🔫➡️🌃": "John Wick",
    "👻💥": "Ghostbusters", "🚂➡️🪄🪨": "Harry Potter and the Philosopher's stone", "🕵️‍♂️🔍➡️🇬🇧": "Sherlock Holmes", "🔪🤡➡️Gotham": "Joker",
    "👨‍🍳🐀": "Ratatouille", "🤵‍♂️🤵‍♂️👩‍💼": "Ocean's Eleven", "👨‍👧‍👦➡️🏡": "P.S. I Love You", "🚗🏎️": "Fast & Furious", "🕵️‍♂️🔫➡️🔪": "Knives Out",
    "👸👸➡️🏰🥶": "Frozen", "🤠🧸➡️🚀": "Toy Story", "🧤🏃‍♂️🏃‍♂️": "Catch Me If You Can", "👧👦➡️🌉🏰": "The Princess Bride", "👨‍🍳🍝": "Chef",
    "👨‍🚀👨‍🚀🚀": "Apollo 13", "👻➡️🏠": "Paranormal Activity", "👩‍🎤➡️🎤": "A Star Is Born", "🔫🔫🔫": "The Departed", "👩‍❤️‍💋‍👨➡️🏝️": "Cast Away",
    "🚂➡️🗺️": "Polar Express", "🤵👰➡️🏰": "Shrek", "💰💼🐺": "The Wolf of Wall Street"
}
GAMES = {
    "0": {"name": "Dare", "emoji": "🎯"}, 
    "1": {"name": "Dumb Charades", "emoji": "🎭"},
    "2": {"name": "Emoji Movies", "emoji": "🎬"}
}

# --- TASK TRACKERS ---
# These dictionaries will keep track of available tasks for each team for each game.
team_dare_trackers = {}
team_charades_trackers = {}
team_bollywood_movie_trackers = {}
team_hollywood_movie_trackers = {}

# --- FLASK ROUTES ---
@app.route('/')
def index():
    with app.app_context():
        db.create_all()
    return render_template('index.html')

@app.route('/api/teams', methods=['GET', 'POST'])
def manage_teams():
    if request.method == 'POST':
        team_name = request.json.get('name')
        if not team_name or Team.query.filter_by(name=team_name).first():
            return jsonify({'error': 'Invalid or duplicate team name'}), 400
        new_team = Team(name=team_name)
        db.session.add(new_team)
        db.session.commit()
    teams = Team.query.order_by(Team.score.desc()).all()
    return jsonify([{'id': team.id, 'name': team.name, 'score': team.score} for team in teams])

@app.route('/api/teams/<int:team_id>/score', methods=['POST'])
def update_score(team_id):
    team = Team.query.get_or_404(team_id)
    new_score = request.json.get('score')
    if new_score is None:
        return jsonify({'error': 'Missing score'}), 400
    team.score = new_score
    db.session.commit()
    return jsonify({'success': True, 'name': team.name, 'score': team.score})

@app.route('/api/task', methods=['POST'])
def get_task():
    game_id = request.json.get('game_id')
    team_id = request.json.get('team_id')
    category = request.json.get('category')
    task_data = {}

    if game_id == "0": # Dare
        if team_id not in team_dare_trackers or not team_dare_trackers[team_id]:
            team_dare_trackers[team_id] = random.sample(DARE_TASKS, len(DARE_TASKS))
        task = team_dare_trackers[team_id].pop()
        task_data = {"type": "Dare", "task": task}
    
    elif game_id == "1": # Dumb Charades
        if team_id not in team_charades_trackers or not team_charades_trackers[team_id]:
            team_charades_trackers[team_id] = random.sample(CHARADES_TASKS, len(CHARADES_TASKS))
        task = team_charades_trackers[team_id].pop()
        task_data = {"type": "Dumb Charades", "task": task}
        
    elif game_id == "2": # Emoji Movies
        if category == 'bollywood':
            if team_id not in team_bollywood_movie_trackers or not team_bollywood_movie_trackers[team_id]:
                team_bollywood_movie_trackers[team_id] = random.sample(list(BOLLYWOOD_EMOJI_MOVIES.items()), len(BOLLYWOOD_EMOJI_MOVIES))
            emoji, answer = team_bollywood_movie_trackers[team_id].pop()
        else: # Hollywood
            if team_id not in team_hollywood_movie_trackers or not team_hollywood_movie_trackers[team_id]:
                team_hollywood_movie_trackers[team_id] = random.sample(list(HOLLYWOOD_EMOJI_MOVIES.items()), len(HOLLYWOOD_EMOJI_MOVIES))
            emoji, answer = team_hollywood_movie_trackers[team_id].pop()
        
        task_data = {"type": "Emoji Movies", "task": {"emoji": emoji, "answer": answer}}
        
    return jsonify(task_data)

if __name__ == '__main__':
    app.run(debug=True)