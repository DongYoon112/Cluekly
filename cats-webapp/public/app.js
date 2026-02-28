const catName = document.getElementById("catName");
const catMeta = document.getElementById("catMeta");
const catFact = document.getElementById("catFact");
const ticker = document.getElementById("ticker");
const newCatButton = document.getElementById("newCatButton");

async function loadCat() {
  const response = await fetch("/api/cat-of-the-moment");
  const data = await response.json();

  catName.textContent = `${data.name} is online.`;
  catMeta.textContent = `${data.color} | mood: ${data.mood} | hobby: ${data.hobby}`;
  catFact.textContent = `Fact: ${data.fact}`;
  ticker.textContent = `Live feed: ${data.name} is currently ${data.hobby}. Generated ${new Date(data.generatedAt).toLocaleTimeString()}.`;
}

newCatButton.addEventListener("click", loadCat);
loadCat();
setInterval(loadCat, 15000);
