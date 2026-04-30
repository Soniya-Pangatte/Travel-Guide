// script.js — Updated to navigate cards to state pages

document.addEventListener("DOMContentLoaded", () => {
  const cards = document.querySelectorAll(".card");

  cards.forEach(card => {
    // Make card look clickable
    card.style.cursor = "pointer";

    card.addEventListener("click", () => {
      // Get state name from the h3 inside the card
      const stateName = card.querySelector("h3")?.textContent?.trim();
      if (!stateName) return;

      // Map state name to URL slug
      const slugMap = {
        "Andhra Pradesh": "andhra-pradesh",
        "Arunachal Pradesh": "arunachal-pradesh",
        "Assam": "assam",
        "Bihar": "bihar",
        "Chhattisgarh": "chhattisgarh",
        "Goa": "goa",
        "Gujarat": "gujarat",
        "Haryana": "haryana",
        "Himachal Pradesh": "himachal-pradesh",
        "Himachal Pradesh ": "himachal-pradesh",
        "Jammu & Kashmir": "jammu-kashmir",
        "Jammu and Kashmir": "jammu-kashmir",
        "Jharkhand": "jharkhand",
        "Karnataka": "karnataka",
        "Kerala": "kerala",
        "Madhya Pradesh": "madhya-pradesh",
        "Maharashtra": "maharashtra",
        "Manipur": "manipur",
        "Meghalaya": "meghalaya",
        "Mizoram": "mizoram",
        "Nagaland": "nagaland",
        "Odisha": "odisha",
        "Punjab": "punjab",
        "Rajasthan": "rajasthan",
        "Sikkim": "sikkim",
        "Tamil Nadu": "tamil-nadu",
        "Telangana": "telangana",
        "Tripura": "tripura",
        "Uttar Pradesh": "uttar-pradesh",
        "West Bengal": "west-bengal",
        "Andaman and Nicobar Islands": "andaman-nicobar",
        "Chandigarh": "chandigarh",
        "Dadra and Nagar Haveli and Daman and Diu": "dadra-nagar-haveli",
        "Lakshadweep": "lakshadweep",
        "Delhi": "delhi",
        "Puducherry": "puducherry",
        "Ladakh": "ladakh",
      };

      const slug = slugMap[stateName];
      if (slug) {
        window.location.href = "state.html?state=" + slug;
      } else {
        alert("Coming soon: " + stateName);
      }
    });
  });

  // Contact form
  const form = document.querySelector('.contact form');
  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();

      const nameEl  = form.querySelector('input[type="text"]');
      const emailEl = form.querySelector('input[type="email"]');
      const msgEl   = form.querySelector('textarea');

      if (!nameEl.value.trim() || !emailEl.value.trim() || !msgEl.value.trim()) {
        alert('Please fill in all required fields!');
        return;
      }

      alert('Thank you, ' + nameEl.value.trim() + '! Your message has been sent.');
      form.reset();
    });
  }
});
