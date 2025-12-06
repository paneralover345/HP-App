

(async function() {
 
  const SQL = await initSqlJs({
    locateFile: filename => `https://cdn.jsdelivr.net/npm/sql.js@1.8.0/dist/${filename}`
  });


  let db = null;

  const createTablesSQL = `
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS houses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    founder TEXT,
    common_room TEXT
  );
  CREATE TABLE IF NOT EXISTS characters (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT,
    house_id INTEGER,
    born_year INTEGER,
    FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE SET NULL
  );`;

  const seedSQL = [
    `INSERT INTO houses (name, founder, common_room) VALUES ('Gryffindor','Godric Gryffindor','Gryffindor Tower');`,
    `INSERT INTO houses (name, founder, common_room) VALUES ('Slytherin','Salazar Slytherin','Slytherin Dungeon');`,
    `INSERT INTO houses (name, founder, common_room) VALUES ('Hufflepuff','Helga Hufflepuff','Hufflepuff Basement');`,
    `INSERT INTO houses (name, founder, common_room) VALUES ('Ravenclaw','Rowena Ravenclaw','Ravenclaw Tower');`,
    `INSERT INTO houses (name, founder, common_room) VALUES ('Beauxbatons','Unknown','Beauxbatons Academy');`,
    // characters (≥5)
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Harry Potter','Student', (SELECT id FROM houses WHERE name='Gryffindor'), 1980);`,
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Hermione Granger','Student', (SELECT id FROM houses WHERE name='Gryffindor'), 1979);`,
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Draco Malfoy','Student', (SELECT id FROM houses WHERE name='Slytherin'), 1980);`,
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Luna Lovegood','Student', (SELECT id FROM houses WHERE name='Ravenclaw'), 1981);`,
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Cedric Diggory','Student', (SELECT id FROM houses WHERE name='Hufflepuff'), 1977);`,
    `INSERT INTO characters (name, role, house_id, born_year) VALUES ('Albus Dumbledore','Headmaster', NULL, 1881);`
  ];



  function runSQLStatements(dbInstance, sqlArray) {
    dbInstance.exec("BEGIN;");
    sqlArray.forEach(s => dbInstance.exec(s));
    dbInstance.exec("COMMIT;");
  }

  // Creates DB & seed
  document.getElementById("createDb").addEventListener("click", function() {
    db = new SQL.Database(); // new in-memory DB
    try {
      db.exec(createTablesSQL);
      runSQLStatements(db, seedSQL);
      showMessage("Database created and seeded (in memory).");
    } catch (e) {
      console.error(e);
      showMessage("Error creating DB: " + e.message);
    }
  });

  // Run sample queries (three required)
  document.getElementById("runQueries").addEventListener("click", function() {
    if (!db) { showMessage("No DB found. Click 'Create DB & Seed Data' first."); return; }
    const queries = [
      {name: "1) Basic SELECT (all houses)", sql: "SELECT id, name, founder FROM houses ORDER BY name;"},
      {name: "2) JOIN (characters with house)", sql: `SELECT c.name AS character, c.role, h.name AS house FROM characters c LEFT JOIN houses h ON c.house_id = h.id ORDER BY c.name;`},
      {name: "3) Aggregation (count members per house)", sql: `SELECT h.name AS house, COUNT(c.id) AS members FROM houses h LEFT JOIN characters c ON c.house_id = h.id GROUP BY h.id ORDER BY members DESC;`}
    ];
    const out = [];
    queries.forEach(q => {
      const res = db.exec(q.sql);
      out.push(`--- ${q.name} ---`);
      if (res.length === 0) { out.push("(no rows)"); return; }
      const columns = res[0].columns;
      const values = res[0].values;
      out.push(columns.join(" | "));
      values.forEach(row => out.push(row.join(" | ")));
    });
    document.getElementById("queryOutput").textContent = out.join("\n");
  });

  // Export DB to downloadable file
  document.getElementById("exportDb").addEventListener("click", function() {
    if (!db) { showMessage("No DB to export. Create it first."); return; }
    const binaryArray = db.export(); // Uint8Array
    const blob = new Blob([binaryArray], {type: 'application/x-sqlite3'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "hogwarts.sqlite";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  function showMessage(msg) {
    const out = document.getElementById("queryOutput");
    out.textContent = msg;
  }

  // Load spells.json asynch

  async function loadSpells() {
    try {
      const res = await fetch('spells.json');
      if (!res.ok) throw new Error('Could not fetch spells.json');
      const spells = await res.json();
      const tbody = document.querySelector('#spellsTable tbody');
      tbody.innerHTML = '';
      spells.forEach(s => {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${s.rank}</td><td>${s.spell}</td><td>${s.usage}</td>`;
        tbody.appendChild(tr);
      });
      // simple fade-in using CSS class (animation on .card already present)
    } catch (e) {
      console.error(e);
      const tbody = document.querySelector('#spellsTable tbody');
      tbody.innerHTML = `<tr><td colspan="3">Failed to load spells.json</td></tr>`;
    }
  }
  loadSpells();

  // Extra spells toggle
  document.getElementById("revealSpells").addEventListener("click", function(){
    document.getElementById("extraSpells").classList.toggle("hidden");
    if (!document.getElementById("extraSpells").classList.contains("hidden")) {
      document.getElementById("extraSpells").innerHTML = "<p>Accio, additional spells: Obliviate, Sectumsempra, Protego, Riddikulus.</p>";
    }
  });

  // Toggle tips
  document.getElementById("toggleTips").addEventListener("click", function(){
    document.getElementById("tips").classList.toggle("hidden");
  });

  // Quiz
  const answers = ["Gryffindor","Dumbledore","Hedwig"]; // expected answers
  document.getElementById("submitQuiz").addEventListener("click", function() {
    const total = answers.length;
    let answered = 0, score = 0;
    for (let i=1;i<=total;i++){
      const val = document.querySelector(`input[name="q${i}"]:checked`);
      if (val) {
        answered++;
        if (val.value === answers[i-1]) score++;
      }
    }
    if (answered < total) {
      alert("Please answer all questions before submitting.");
      return;
    }
    document.getElementById("results").classList.remove("hidden");
    document.getElementById("scoreText").textContent = `You scored ${score} out of ${total}.`;
    let feedback = "Try again, Muggle!";
    if (score === total) feedback = "Brilliant! You’re a true wizard!";
    else if (score >= Math.ceil(total/2)) feedback = "Good job! But you can do even better.";
    document.getElementById("feedback").textContent = feedback;
  });

  document.getElementById("resetQuiz").addEventListener("click", function() {
    document.getElementById("quizForm").reset();
    document.getElementById("results").classList.add("hidden");
  });



})(); 
