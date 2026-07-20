/**
 * UNSW student info form: collects name, email, WAM, specialisation and study location preferences, generates self-intro text.
 */
(function () {
  // DOM element references
  const preferredNameEl = document.getElementById("preferredName");
  const familyNameEl = document.getElementById("familyName");
  const unswEmailEl = document.getElementById("unswEmail");
  const wamEl = document.getElementById("wam");
  const specialisationEl = document.getElementById("specialisation");
  const selectAllEl = document.getElementById("selectAll");
  const mainLibraryEl = document.getElementById("mainLibrary");
  const lawLibraryEl = document.getElementById("lawLibrary");
  const scienceEngineeringBuildingEl = document.getElementById(
    "scienceEngineeringBuilding"
  );
  const resetButtonEl = document.getElementById("resetButton");
  const outputTextEl = document.getElementById("outputText");

  // Study location options and display order
  const LOCATION_ORDER = [
    { el: mainLibraryEl, name: "Main Library" },
    { el: lawLibraryEl, name: "Law Library" },
    {
      el: scienceEngineeringBuildingEl,
      name: "Science and Engineering Building",
    },
  ];

  /** Validates name: 3-50 chars, letters only */
  function isValidName(s) {
    if (typeof s !== "string" || s.length < 3 || s.length > 50) return false;
    return /^[a-zA-Z]+$/.test(s);
  }

  /** Validates UNSW email: z-number or preferred.family format */
  function isValidEmail(email, preferred, family) {
    if (
      typeof email !== "string" ||
      !email.endsWith("@unsw.edu.au")
    )
      return false;
    const local = email.slice(0, -"@unsw.edu.au".length);
    if (/^z[0-9]{7}$/.test(local)) return true;
    const expected = preferred + "." + family;
    return local === expected;
  }

  /** Validates WAM: 0-100, at most 2 decimal places */
  function isValidWAM(s) {
    if (typeof s !== "string" || s.trim() === "") return false;
    const n = parseFloat(s);
    if (Number.isNaN(n) || n < 0 || n > 100) return false;
    const parts = s.trim().split(".");
    if (parts.length > 2) return false;
    if (parts.length === 2 && parts[1].length > 2) return false;
    return true;
  }

  /** Maps WAM to academic standing (HD/D/C/P/F) */
  function getStanding(wam) {
    const n = parseFloat(wam);
    if (n >= 85) return "High Distinction";
    if (n >= 75) return "Distinction";
    if (n >= 65) return "Credit";
    if (n >= 50) return "Pass";
    return "Fail";
  }

  /** Builds location sentence from selected checkboxes */
  function getLocationText() {
    const selected = LOCATION_ORDER.filter(({ el }) => el.checked).map(
      ({ name }) => name
    );
    if (selected.length === 0) return "I have no favourite study location";
    if (selected.length === 1)
      return "my favourite study location is " + selected[0];
    if (selected.length === 2)
      return (
        "my favourite study locations are " +
        selected[0] +
        ", and " +
        selected[1]
      );
    return (
      "my favourite study locations are " +
      selected[0] +
      ", " +
      selected[1] +
      ", and " +
      selected[2]
    );
  }

  /** Validates form and renders self-intro to output */
  function render() {
    const preferred = preferredNameEl.value.trim();
    const family = familyNameEl.value.trim();
    const email = unswEmailEl.value.trim();
    const wamStr = wamEl.value.trim();
    const spec = specialisationEl.value;

    if (!isValidName(preferred)) {
      outputTextEl.value = "Please input a valid preferred name";
      return;
    }
    if (!isValidName(family)) {
      outputTextEl.value = "Please input a valid family name";
      return;
    }
    if (!isValidEmail(email, preferred, family)) {
      outputTextEl.value = "Please input a valid UNSW email";
      return;
    }
    if (!isValidWAM(wamStr)) {
      outputTextEl.value = "Please input a valid WAM";
      return;
    }

    const standing = getStanding(wamStr);
    const locations = getLocationText();
    const isZEmail = /^z[0-9]{7}@unsw\.edu\.au$/.test(email);
    let namePart;
    if (isZEmail) {
      const zId = email.slice(0, email.indexOf("@"));
      namePart = "My name is " + preferred + " " + family + " (" + zId + "),";
    } else {
      namePart = "My name is " + preferred + " " + family + ",";
    }
    outputTextEl.value =
      namePart +
      " my academic standing is " +
      standing +
      ". I specialise in " +
      spec +
      ", and " +
      locations +
      ".";
  }

  /** Syncs "Select All" checkbox from individual location checkboxes */
  function syncSelectAllFromLocations() {
    selectAllEl.checked = LOCATION_ORDER.every(({ el }) => el.checked);
  }

  /** Toggles all location checkboxes when "Select All" changes */
  function onSelectAllChange() {
    LOCATION_ORDER.forEach(({ el }) => {
      el.checked = selectAllEl.checked;
    });
    render();
  }

  /** Syncs "Select All" and re-renders when a location checkbox changes */
  function onLocationChange() {
    syncSelectAllFromLocations();
    render();
  }

  // Event listeners
  preferredNameEl.addEventListener("blur", render);
  familyNameEl.addEventListener("blur", render);
  unswEmailEl.addEventListener("blur", render);
  wamEl.addEventListener("blur", render);
  specialisationEl.addEventListener("change", render);
  selectAllEl.addEventListener("change", onSelectAllChange);
  mainLibraryEl.addEventListener("change", onLocationChange);
  lawLibraryEl.addEventListener("change", onLocationChange);
  scienceEngineeringBuildingEl.addEventListener("change", onLocationChange);
  resetButtonEl.addEventListener("click", function () {
    outputTextEl.value = "";
    preferredNameEl.value = "";
    familyNameEl.value = "";
    unswEmailEl.value = "";
    wamEl.value = "";
    specialisationEl.selectedIndex = 0;
    selectAllEl.checked = false;
    LOCATION_ORDER.forEach(({ el }) => (el.checked = false));
  });
})();
