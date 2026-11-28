require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event;
global.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(global, "navigator", {
  configurable: true,
  value: dom.window.navigator,
});

const React = require("react");
const { cleanup, fireEvent, render, screen, waitFor } = require("@testing-library/react");
const { HousesPage } = require("../src/renderer/src/pages/HousesPage.tsx");

const house = {
  id: 1,
  name: "Java",
  color_hex: "#E76F51",
  motto: "Build together",
  description: "A house for builders.",
};
const fullPermissions = { canCreate: true, canUpdate: true, canDelete: true };

function installDesktop(overrides = {}) {
  window.desktop = {
    listHouses: async () => ({
      data: [house],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    createHouse: async () => house,
    updateHouse: async () => house,
    deleteHouse: async () => undefined,
    ...overrides,
  };
}

test("house list reports API errors rather than rendering an empty roster", async (t) => {
  installDesktop({
    listHouses: async () => {
      throw new Error("House access denied.");
    },
  });
  render(React.createElement(HousesPage, fullPermissions));
  t.after(() => cleanup());

  assert.equal((await screen.findByRole("alert")).textContent, "House access denied.");
  assert.equal(screen.queryByText("No houses have been configured."), null);
});

test("house management validates identity fields and confirms deletion", async (t) => {
  let createdInput;
  let deletedId;
  installDesktop({
    createHouse: async (input) => {
      createdInput = input;
      return house;
    },
    deleteHouse: async (id) => {
      deletedId = id;
    },
  });
  render(React.createElement(HousesPage, fullPermissions));
  t.after(() => cleanup());
  await screen.findByRole("heading", { name: "Java" });

  fireEvent.click(screen.getByRole("button", { name: "Add house" }));
  fireEvent.change(screen.getByLabelText("House name"), {
    target: { value: "Ruby" },
  });
  fireEvent.change(screen.getByLabelText("House color"), {
    target: { value: "#bb1234" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create house" }));

  await waitFor(() => assert.equal(createdInput.name, "Ruby"));
  assert.equal(createdInput.color_hex, "#BB1234");
  assert.equal(createdInput.motto, null);
  assert.equal(createdInput.description, null);

  const houseCard = screen.getByRole("heading", { name: "Java" }).closest("article");
  fireEvent.click(houseCard.querySelector(".danger-button"));
  fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
  await waitFor(() => assert.equal(deletedId, 1));
  assert.ok(await screen.findByText("Java was deleted."));
});

test("house mutations are hidden without matching permissions", async (t) => {
  installDesktop();
  render(
    React.createElement(HousesPage, {
      canCreate: false,
      canUpdate: false,
      canDelete: false,
    }),
  );
  t.after(() => cleanup());
  await screen.findByRole("heading", { name: "Java" });

  assert.equal(screen.queryByRole("button", { name: "Add house" }), null);
  assert.equal(screen.queryByRole("button", { name: "Edit" }), null);
  assert.equal(screen.queryByRole("button", { name: "Delete" }), null);
});
