const $ = id => document.getElementById(id);

let members = JSON.parse(localStorage.getItem("members")) || [];
let expenses = JSON.parse(localStorage.getItem("expenses")) || [];
let settlements = null;
let editingExpenseId = null;
let editingMemberId = null;
const themeModes = ["system", "dark", "light"];
let themePreference = localStorage.getItem("themePreference");

if (!themeModes.includes(themePreference)) {
    themePreference = "system";
}

function applyThemePreference() {
    const root = document.documentElement;
    const themeDisplay = {
        system: { icon: "◐", label: "System" },
        dark: { icon: "☾", label: "Dark" },
        light: { icon: "☀", label: "Light" }
    }[themePreference];

    if (themePreference === "system") {
        root.removeAttribute("data-theme");
    } else {
        root.dataset.theme = themePreference;
    }

    $("themeIcon").textContent = themeDisplay.icon;
    $("themeLabel").textContent = themeDisplay.label;
    $("themeToggle").setAttribute(
        "aria-label",
        `Color theme: ${themeDisplay.label}. Activate to change.`
    );
    $("themeToggle").title = `Color theme: ${themeDisplay.label}`;
}

$("themeToggle").addEventListener("click", () => {
    const currentIndex = themeModes.indexOf(themePreference);
    themePreference = themeModes[(currentIndex + 1) % themeModes.length];
    localStorage.setItem("themePreference", themePreference);
    applyThemePreference();
});

applyThemePreference();

function showAuthorImage() {
    $("authorImage").classList.remove("hidden");
    $("authorAvatarPlaceholder").classList.add("hidden");
}

function showAvatarPlaceholder() {
    $("authorImage").classList.add("hidden");
    $("authorAvatarPlaceholder").classList.remove("hidden");
}

$("authorImage").addEventListener("load", showAuthorImage);
$("authorImage").addEventListener("error", showAvatarPlaceholder);

if ($("authorImage").complete) {
    if ($("authorImage").naturalWidth > 0) {
        showAuthorImage();
    } else {
        showAvatarPlaceholder();
    }
}

$("aboutBtn").addEventListener("click", () => {
    $("aboutDialog").showModal();
});

$("closeAboutBtn").addEventListener("click", () => {
    $("aboutDialog").close();
});

$("aboutDialog").addEventListener("click", event => {
    if (event.target === $("aboutDialog")) {
        $("aboutDialog").close();
    }
});

function saveData() {
    localStorage.setItem("members", JSON.stringify(members));
    localStorage.setItem("expenses", JSON.stringify(expenses));
}

function showScreen(screenId) {
    ["welcomeScreen", "memberSetupScreen", "appScreen"].forEach(id => {
        $(id).classList.toggle("hidden", id !== screenId);
    });
}

function money(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(amount / 100);
}

function parsePaise(value) {
    if (typeof value !== "string" || value.trim() === "") return null;

    const amount = Number(value);
    const paiseValue = amount * 100;
    if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(paiseValue)) {
        return null;
    }

    const paise = Math.round(paiseValue);
    if (
        !Number.isSafeInteger(paise) ||
        Math.abs(paiseValue - paise) > 1e-7
    ) {
        return null;
    }

    return paise;
}

function uid() {
    return crypto.randomUUID();
}

function memberName(id) {
    return members.find(m => m.id === id)?.name || "Unknown";
}

function getContributions(expense) {
    // New format: { memberId: amountInPaise, ... }
    if (expense.contributions && typeof expense.contributions === "object") {
        return expense.contributions;
    }

    // Backward compatibility with older expenses.
    return expense.payer ? { [expense.payer]: expense.amount } : {};
}

// MEMBERS

function renderMembers() {
    $("memberList").innerHTML = members.map(m => `
        <div class="member">
            ${editingMemberId === m.id
                ? `<input class="member-name-input" data-member-name="${m.id}"
                    type="text" value="${escapeHTML(m.name)}"
                    aria-label="Edit member name">`
                : `<span>${escapeHTML(m.name)}</span>`}
            <div class="member-actions">
                ${editingMemberId === m.id
                    ? `<button class="secondary" data-save-member="${m.id}" type="button">Save</button>
                        <button class="danger" data-cancel-member type="button">Cancel</button>`
                    : `<button class="secondary" data-edit-member="${m.id}" type="button">Edit</button>
                        <button class="danger" data-remove="${m.id}" type="button">Remove</button>`}
            </div>
        </div>
    `).join("");

    renderContributionInputs();
    renderParticipants();

    $("continueToAppBtn").disabled = members.length < 2;
    $("setupResetBtn").classList.toggle("hidden", members.length === 0);
    $("memberSetupHint").textContent = members.length < 2
        ? members.length === 0
            ? "Add at least two members to continue."
            : "Add one more member to continue."
        : `${members.length} members added.`;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

$("addMemberBtn").addEventListener("click", () => {
    const name = $("memberName").value.trim();

    if (!name) return alert("Enter member name");

    if (members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
        return alert("Member already exists");
    }

    members.push({ id: uid(), name });

    $("memberName").value = "";

    saveData();
    renderMembers();
    restoreExpenseDraft();
    invalidateResults();
});

$("memberName").addEventListener("keydown", e => {
    if (e.key === "Enter") $("addMemberBtn").click();
});

$("memberList").addEventListener("click", e => {
    const editButton = e.target.closest("[data-edit-member]");
    if (editButton) {
        editingMemberId = editButton.dataset.editMember;
        renderMembers();
        restoreExpenseDraft();
        const input = $("memberList").querySelector(".member-name-input");
        input.focus();
        input.select();
        return;
    }

    const saveButton = e.target.closest("[data-save-member]");
    if (saveButton) {
        const member = members.find(m => m.id === saveButton.dataset.saveMember);
        const input = $("memberList").querySelector(".member-name-input");
        if (!member || !input) return;

        const name = input.value.trim();
        if (!name) return alert("Enter member name");

        if (members.some(m =>
            m.id !== member.id && m.name.toLowerCase() === name.toLowerCase()
        )) {
            return alert("Member already exists");
        }

        member.name = name;
        editingMemberId = null;
        saveData();
        renderMembers();
        restoreExpenseDraft();
        renderExpenses();
        invalidateResults();
        return;
    }

    if (e.target.closest("[data-cancel-member]")) {
        editingMemberId = null;
        renderMembers();
        restoreExpenseDraft();
        return;
    }

    const removeButton = e.target.closest("[data-remove]");
    const id = removeButton?.dataset.remove;
    if (!id) return;

    if (!confirm("Remove this member from the group?")) return;

    members = members.filter(m => m.id !== id);

    expenses = expenses.map(ex => {
        const shares = { ...ex.shares };
        delete shares[id];

        const contributions = { ...getContributions(ex) };
        delete contributions[id];

        return {
            ...ex,
            payer: ex.payer === id ? "" : ex.payer,
            contributions,
            participants: ex.participants.filter(p => p !== id),
            shares
        };
    });

    saveData();
    renderMembers();
    restoreExpenseDraft();
    renderExpenses();
    invalidateResults();
});

$("memberList").addEventListener("keydown", e => {
    if (e.key === "Enter" && e.target.matches(".member-name-input")) {
        $("memberList").querySelector("[data-save-member]").click();
    } else if (e.key === "Escape" && e.target.matches(".member-name-input")) {
        $("memberList").querySelector("[data-cancel-member]").click();
    }
});

$("getStartedBtn").addEventListener("click", () => {
    showScreen("memberSetupScreen");
});

$("backToWelcomeBtn").addEventListener("click", () => {
    showScreen("welcomeScreen");
});

$("continueToAppBtn").addEventListener("click", () => {
    if (members.length < 2) return;
    showScreen("appScreen");
});

$("editMembersBtn").addEventListener("click", () => {
    showScreen("memberSetupScreen");
});

// PARTICIPANTS

function renderParticipants() {
    $("participants").innerHTML = members.map(m => `
        <label class="participant">
            <input type="checkbox" class="participant-check"
                value="${m.id}">
            ${escapeHTML(m.name)}
        </label>
    `).join("");

    renderShareInputs();
}

function renderContributionInputs() {
    $("contributions").innerHTML = members.map(m => `
        <div class="contribution-row">
            <label for="contribution-${m.id}">
                ${escapeHTML(m.name)}
            </label>

            <input type="number"
                id="contribution-${m.id}"
                class="contribution-input"
                data-id="${m.id}"
                min="0"
                step="0.01"
                placeholder="Amount (₹)">
        </div>
    `).join("");

    updateContributionTotal();
}

function updateContributionTotal() {
    let total = 0;

    for (const input of document.querySelectorAll(".contribution-input")) {
        if (input.value === "") continue;

        const contribution = parsePaise(input.value);
        if (
            contribution === null ||
            !Number.isSafeInteger(total + contribution)
        ) {
            $("contributionTotal").textContent = "Contributions: Invalid amount";
            return;
        }

        total += contribution;
    }

    $("contributionTotal").textContent = `Contributions: ${money(total)}`;
}

function getParticipants() {
    return [...document.querySelectorAll(".participant-check:checked")]
        .map(input => input.value);
}

// EQUAL / CUSTOM SPLIT

$("equalSplit").addEventListener("change", () => {
    $("customShares").classList.toggle(
        "hidden",
        $("equalSplit").checked
    );

    renderShareInputs();
    saveExpenseDraft();
});

$("participants").addEventListener("change", () => {
    renderShareInputs();
    saveExpenseDraft();
});

function renderShareInputs() {
    const previousShares = Object.fromEntries(
        [...document.querySelectorAll(".share-input")]
            .map(input => [input.dataset.id, input.value])
    );

    const selected = getParticipants();

    $("shareInputs").innerHTML = selected.map(id => `
        <div class="share-row">
            <label>${escapeHTML(memberName(id))}</label>

            <input type="number"
                min="0"
                step="0.01"
                class="share-input"
                data-id="${id}"
                placeholder="Amount">
        </div>
    `).join("");

    document.querySelectorAll(".share-input").forEach(input => {
        input.value = previousShares[input.dataset.id] || "";
    });
}

// SAVE / RESTORE EXPENSE DRAFT

function saveExpenseDraft() {
    const draft = {
        title: $("expenseTitle").value,
        amount: $("expenseAmount").value,
        editingExpenseId,

        contributions: Object.fromEntries(
            [...document.querySelectorAll(".contribution-input")]
                .filter(input => input.value !== "")
                .map(input => [input.dataset.id, input.value])
        ),

        participants: getParticipants(),

        equal: $("equalSplit").checked,

        shares: Object.fromEntries(
            [...document.querySelectorAll(".share-input")]
                .filter(input => input.value !== "")
                .map(input => [input.dataset.id, input.value])
        )
    };

    localStorage.setItem("expenseDraft", JSON.stringify(draft));
}

function restoreExpenseDraft() {
    const draft = JSON.parse(
        localStorage.getItem("expenseDraft") || "null"
    );

    if (!draft) return;

    editingExpenseId = expenses.some(expense => expense.id === draft.editingExpenseId)
        ? draft.editingExpenseId
        : null;
    updateExpenseFormMode();

    $("expenseTitle").value = draft.title || "";
    $("expenseAmount").value = draft.amount || "";

    $("equalSplit").checked = draft.equal !== false;

    $("customShares").classList.toggle(
        "hidden",
        $("equalSplit").checked
    );

    document.querySelectorAll(".contribution-input").forEach(input => {
        input.value = draft.contributions?.[input.dataset.id] || "";
    });

    document.querySelectorAll(".participant-check").forEach(input => {
        input.checked = (draft.participants || []).includes(input.value);
    });

    renderShareInputs();

    document.querySelectorAll(".share-input").forEach(input => {
        input.value = draft.shares?.[input.dataset.id] || "";
    });

    updateContributionTotal();
}

function clearExpenseDraft() {
    localStorage.removeItem("expenseDraft");
}

function updateExpenseFormMode() {
    const isEditing = editingExpenseId !== null;
    $("expenseFormTitle").textContent = isEditing
        ? "🧾 Edit Expense"
        : "🧾 Add Expense";
    $("addExpenseBtn").textContent = isEditing
        ? "Save Changes"
        : "+ Add Expense";
    $("cancelEditBtn").classList.toggle("hidden", !isEditing);
}

function resetExpenseForm() {
    editingExpenseId = null;
    $("expenseTitle").value = "";
    $("expenseAmount").value = "";
    $("equalSplit").checked = true;
    $("customShares").classList.add("hidden");
    clearExpenseDraft();
    updateExpenseFormMode();
    renderContributionInputs();
    renderParticipants();
}

$("expenseTitle").addEventListener("input", saveExpenseDraft);
$("expenseAmount").addEventListener("input", saveExpenseDraft);

$("contributions").addEventListener("input", () => {
    updateContributionTotal();
    saveExpenseDraft();
});

$("shareInputs").addEventListener("input", saveExpenseDraft);

function editExpense(id) {
    const expense = expenses.find(item => item.id === id);
    if (!expense) return;

    editingExpenseId = id;
    $("expenseTitle").value = expense.title;
    $("expenseAmount").value = (expense.amount / 100).toFixed(2);
    $("equalSplit").checked = expense.equal !== false;

    document.querySelectorAll(".contribution-input").forEach(input => {
        const contribution = getContributions(expense)[input.dataset.id] || 0;
        input.value = contribution ? (contribution / 100).toFixed(2) : "";
    });

    document.querySelectorAll(".participant-check").forEach(input => {
        input.checked = expense.participants.includes(input.value);
    });

    $("customShares").classList.toggle(
        "hidden",
        $("equalSplit").checked
    );
    renderShareInputs();
    document.querySelectorAll(".share-input").forEach(input => {
        const share = expense.shares[input.dataset.id] || 0;
        input.value = share ? (share / 100).toFixed(2) : "";
    });

    updateContributionTotal();
    updateExpenseFormMode();
    saveExpenseDraft();
    $("expenseFormTitle").scrollIntoView({ behavior: "smooth" });
}

function cancelExpenseEdit() {
    if (editingExpenseId === null) return;
    resetExpenseForm();
}

$("cancelEditBtn").addEventListener("click", cancelExpenseEdit);

// ADD EXPENSE

$("addExpenseBtn").addEventListener("click", () => {
    const title = $("expenseTitle").value.trim();
    const amount = parsePaise($("expenseAmount").value);
    const participants = getParticipants();
    const equal = $("equalSplit").checked;

    if (!title) {
        return alert("Enter expense description");
    }

    if (amount === null || amount <= 0) {
        return alert("Enter a valid amount");
    }

    if (!participants.length) {
        return alert("Select participants");
    }

    // MULTIPLE CONTRIBUTIONS

    const contributions = {};
    let contributionTotal = 0;
    let hasContribution = false;

    for (const input of document.querySelectorAll(".contribution-input")) {
        if (input.value === "") continue;

        const contribution = parsePaise(input.value);
        if (contribution === null) {
            return alert("Enter valid contributions with up to 2 decimal places");
        }

        if (contribution > 0) {
            contributions[input.dataset.id] = contribution;
            contributionTotal += contribution;
            if (!Number.isSafeInteger(contributionTotal)) {
                return alert("The total contributions are too large");
            }
            hasContribution = true;
        }
    }

    if (!hasContribution) {
        return alert("Enter at least one contribution");
    }

    if (contributionTotal !== amount) {
        return alert(
            `Contributions add up to ${money(contributionTotal)}, but the expense amount is ${money(amount)}.`
        );
    }

    // CALCULATE SHARES

    const shares = {};

    if (equal) {

        const base = Math.floor(amount / participants.length);
        const remainder = amount % participants.length;

        participants.forEach((id, index) => {
            shares[id] = base + (index < remainder ? 1 : 0);
        });

    } else {

        let total = 0;

        for (const input of document.querySelectorAll(".share-input")) {
            const share = parsePaise(input.value);
            if (share === null) {
                return alert("Enter a valid share for every participant");
            }

            shares[input.dataset.id] = share;
            total += share;
            if (!Number.isSafeInteger(total)) {
                return alert("The total shares are too large");
            }
        }

        if (Object.keys(shares).length !== participants.length) {
            return alert("Enter a valid share for every participant");
        }

        if (total !== amount) {
            return alert(`Shares must total ${money(amount)}`);
        }
    }

    // SAVE EXPENSE
    const updatedExpense = {
        id: editingExpenseId || uid(),
        title,
        amount,
        contributions,
        participants,
        equal,
        shares
    };

    if (editingExpenseId) {
        expenses = expenses.map(expense =>
            expense.id === editingExpenseId ? updatedExpense : expense
        );
    } else {
        expenses.push(updatedExpense);
    }

    saveData();
    resetExpenseForm();
    renderExpenses();
    invalidateResults();
});

// EXPENSE LIST

function renderExpenses() {
    $("expenseList").innerHTML = expenses.length
        ? expenses.map(e => `
            <div class="expense-item">

                <strong>${escapeHTML(e.title)}</strong>

                <h3>${money(e.amount)}</h3>

                <p>
                    Paid by:
                    ${Object.entries(getContributions(e))
                        .filter(([, amount]) => amount > 0)
                        .map(([id, amount]) =>
                            `${escapeHTML(memberName(id))} (${money(amount)})`
                        ).join(", ") || "No contributions recorded"}
                </p>

                <p>
                    Participants:
                    ${e.participants.map(id =>
                        escapeHTML(memberName(id))
                    ).join(", ")}
                </p>

                <div class="expense-actions">
                    <button class="icon-button secondary" data-edit="${e.id}"
                        type="button" aria-label="Edit expense" title="Edit expense">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9"></path>
                            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"></path>
                        </svg>
                    </button>
                    <button class="icon-button danger" data-delete="${e.id}"
                        type="button" aria-label="Delete expense" title="Delete expense">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 6h18"></path>
                            <path d="M8 6V4h8v2"></path>
                            <path d="m19 6-1 14H6L5 6"></path>
                            <path d="M10 11v5M14 11v5"></path>
                        </svg>
                    </button>
                </div>

            </div>
        `).join("")
        : '<p class="empty">No expenses added yet.</p>';

    const total = expenses.reduce((sum, e) => sum + e.amount, 0);

    $("totalExpenses").textContent = `Total: ${money(total)}`;
}

$("expenseList").addEventListener("click", e => {
    const editButton = e.target.closest("[data-edit]");
    if (editButton) {
        editExpense(editButton.dataset.edit);
        return;
    }

    const deleteButton = e.target.closest("[data-delete]");
    const id = deleteButton?.dataset.delete;

    if (!id) return;
    if (!confirm("Delete this expense?")) return;

    if (id === editingExpenseId) resetExpenseForm();

    expenses = expenses.filter(ex => ex.id !== id);

    saveData();
    renderExpenses();
    invalidateResults();
});

// CALCULATE SETTLEMENT

function createTransfers(balances, title) {
    const debtors = [];
    const creditors = [];

    Object.entries(balances).forEach(([id, amount]) => {
        if (amount < 0) {
            debtors.push({ id, amount: -amount });
        }

        if (amount > 0) {
            creditors.push({ id, amount });
        }
    });

    const transfers = [];

    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {

        const amount = Math.min(
            debtors[i].amount,
            creditors[j].amount
        );

        if (amount > 0) {
            transfers.push({
                from: debtors[i].id,
                to: creditors[j].id,
                amount,
                title
            });
        }

        debtors[i].amount -= amount;
        creditors[j].amount -= amount;

        if (debtors[i].amount === 0) i++;
        if (creditors[j].amount === 0) j++;
    }

    return transfers;
}

function groupTransfersByPair(transfers) {
    const grouped = new Map();

    transfers.forEach(transfer => {
        const key = JSON.stringify([transfer.from, transfer.to]);

        if (!grouped.has(key)) {
            grouped.set(key, {
                from: transfer.from,
                to: transfer.to,
                bills: []
            });
        }

        grouped.get(key).bills.push({
            title: transfer.title,
            amount: transfer.amount
        });
    });

    return [...grouped.values()];
}

function validateExpenseForSettlement(expense, memberIds) {
    if (!expense || !Number.isSafeInteger(expense.amount) || expense.amount <= 0) {
        return "has an invalid amount";
    }

    const participants = expense.participants;
    if (
        !Array.isArray(participants) ||
        participants.length === 0 ||
        new Set(participants).size !== participants.length ||
        participants.some(id => !memberIds.has(id))
    ) {
        return "has invalid participants";
    }

    const contributions = getContributions(expense);
    if (!contributions || typeof contributions !== "object" || Array.isArray(contributions)) {
        return "has invalid contributions";
    }

    let contributionTotal = 0;
    let hasContribution = false;
    for (const [id, amount] of Object.entries(contributions)) {
        if (!memberIds.has(id) || !Number.isSafeInteger(amount) || amount < 0) {
            return "has an invalid contribution";
        }

        contributionTotal += amount;
        if (!Number.isSafeInteger(contributionTotal)) {
            return "has contributions that are too large";
        }
        hasContribution = hasContribution || amount > 0;
    }

    if (!hasContribution || contributionTotal !== expense.amount) {
        return "has contributions that do not match its amount";
    }

    const shares = expense.shares;
    if (!shares || typeof shares !== "object" || Array.isArray(shares)) {
        return "has invalid participant shares";
    }

    const shareIds = Object.keys(shares);
    if (
        shareIds.length !== participants.length ||
        participants.some(id => !Object.prototype.hasOwnProperty.call(shares, id))
    ) {
        return "has invalid participant shares";
    }

    let shareTotal = 0;
    for (const [id, share] of Object.entries(shares)) {
        if (
            !participants.includes(id) ||
            !Number.isSafeInteger(share) ||
            share < 0
        ) {
            return "has an invalid participant share";
        }

        shareTotal += share;
        if (!Number.isSafeInteger(shareTotal)) {
            return "has participant shares that are too large";
        }
    }

    if (shareTotal !== expense.amount) {
        return "has participant shares that do not match its amount";
    }

    return null;
}

function calculateSettlements() {
    if (members.length < 2 || !expenses.length) {
        invalidateResults();
        alert(members.length < 2
            ? "Add at least two members before splitting bills."
            : "Add expenses before splitting bills.");
        return false;
    }

    const memberIds = new Set(members.map(member => member.id));
    if (memberIds.size !== members.length) {
        invalidateResults();
        alert("The group has invalid member data. Review the group before splitting bills.");
        return false;
    }

    let totalExpenses = 0;
    for (const expense of expenses) {
        const error = validateExpenseForSettlement(expense, memberIds);
        if (error) {
            invalidateResults();
            alert(`"${expense.title || "An expense"}" ${error}. Edit or remove it before splitting bills.`);
            return false;
        }

        totalExpenses += expense.amount;
        if (!Number.isSafeInteger(totalExpenses)) {
            invalidateResults();
            alert("The combined expenses are too large to calculate safely.");
            return false;
        }
    }

    const balances = {};

    members.forEach(m => {
        balances[m.id] = 0;
    });

    const transfers = [];

    expenses.forEach(e => {

        const expenseBalances = Object.fromEntries(
            members.map(member => [member.id, 0])
        );

        // CREDIT EVERY CONTRIBUTOR

        Object.entries(getContributions(e)).forEach(([id, amount]) => {

            if (id in balances) {
                balances[id] += amount;
                expenseBalances[id] += amount;
            }

        });

        // DEBIT EVERY PARTICIPANT'S SHARE

        Object.entries(e.shares).forEach(([id, share]) => {

            if (id in balances) {
                balances[id] -= share;
                expenseBalances[id] -= share;
            }

        });

        // GENERATE SETTLEMENT FOR THIS EXPENSE

        transfers.push(
            ...createTransfers(expenseBalances, e.title)
        );

    });

    settlements = {
        balances,
        transfers
    };

    renderResults();
    return true;
}

$("splitBtn").addEventListener("click", calculateSettlements);

// RESULTS

function renderResults() {

    $("results").classList.remove("hidden");
    $("individualBill").classList.add("hidden");

    // BALANCE SUMMARY

    $("balanceList").innerHTML = members.map(m => {

        const balance = settlements.balances[m.id];

        return `
            <div class="balance-box">

                ${escapeHTML(m.name)}

                <strong style="color:${balance >= 0 ? "var(--success)" : "var(--danger-text)"}">
                    ${money(Math.abs(balance))}
                </strong>

                <small>
                    ${balance >= 0 ? "Will receive" : "Needs to pay"}
                </small>

            </div>
        `;

    }).join("");

    // SETTLEMENT TRANSACTIONS

    const transfersByPair = groupTransfersByPair(settlements.transfers);

    $("settlementList").innerHTML = transfersByPair.length
        ? transfersByPair.map(transfer => {
            const total = transfer.bills.reduce(
                (sum, bill) => sum + bill.amount,
                0
            );

            return `
            <div class="transfer">
                <div class="transfer-details">
                    <span>
                        <b>${escapeHTML(memberName(transfer.from))}</b>
                        → <b>${escapeHTML(memberName(transfer.to))}</b>
                    </span>
                    <p class="transfer-reasons">
                        For: ${transfer.bills.map(bill =>
                            escapeHTML(bill.title)
                        ).join(", ")}
                    </p>
                    <p class="transfer-calculation">
                        ${transfer.bills.map(bill => money(bill.amount)).join(" + ")}
                        = <strong>${money(total)}</strong>
                    </p>
                </div>
            </div>
        `;
        }).join("")
        : '<p class="empty">Everyone is settled!</p>';

    // INDIVIDUAL BILLS

    $("individualBills").innerHTML = members.map(m => `
        <div class="member">

            <span>${escapeHTML(m.name)}</span>

            <button data-bill="${m.id}">
                Generate My Bill
            </button>

        </div>
    `).join("");
}

function generateGroupPdf() {
    if (!calculateSettlements()) return;

    const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    const groupedTransfers = groupTransfersByPair(settlements.transfers);
    const generatedAt = new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    }).format(new Date());

    $("groupReportContent").innerHTML = `
        <div class="report-header">
            <h1>Splitzy — Group Expense Report</h1>
            <p>Generated ${escapeHTML(generatedAt)}</p>
        </div>

        <h2>Group Members</h2>
        <p>${members.map(member => escapeHTML(member.name)).join(", ")}</p>

        <h2>Expense Details</h2>
        ${expenses.map(expense => `
            <article class="report-expense">
                <h3>${escapeHTML(expense.title)} <span>${money(expense.amount)}</span></h3>
                <p>
                    <b>Paid by:</b>
                    ${Object.entries(getContributions(expense))
                        .filter(([, amount]) => amount > 0)
                        .map(([id, amount]) =>
                            `${escapeHTML(memberName(id))} (${money(amount)})`
                        ).join(", ")}
                </p>
                <p>
                    <b>Participants:</b>
                    ${expense.participants.map(id =>
                        escapeHTML(memberName(id))
                    ).join(", ")}
                </p>
                <p>
                    <b>Shares:</b>
                    ${Object.entries(expense.shares)
                        .filter(([, amount]) => amount > 0)
                        .map(([id, amount]) =>
                            `${escapeHTML(memberName(id))} (${money(amount)})`
                        ).join(", ")}
                </p>
            </article>
        `).join("")}

        <h2>Total Expenses: ${money(totalExpenses)}</h2>

        <h2>Settlement Summary</h2>
        <div class="report-balances">
            ${members.map(member => {
                const balance = settlements.balances[member.id];
                return `
                    <p>
                        <b>${escapeHTML(member.name)}:</b>
                        ${money(Math.abs(balance))}
                        ${balance > 0 ? "to receive" : balance < 0 ? "to pay" : "settled"}
                    </p>
                `;
            }).join("")}
        </div>

        <h2>Who Pays Whom?</h2>
        ${groupedTransfers.length
            ? groupedTransfers.map(transfer => {
                const total = transfer.bills.reduce(
                    (sum, bill) => sum + bill.amount,
                    0
                );
                return `
                    <article class="report-transfer">
                        <p>
                            <b>${escapeHTML(memberName(transfer.from))}</b>
                            pays
                            <b>${escapeHTML(memberName(transfer.to))}</b>
                        </p>
                        <p>
                            <b>For:</b>
                            ${transfer.bills.map(bill =>
                                escapeHTML(bill.title)
                            ).join(", ")}
                        </p>
                        <p>
                            ${transfer.bills.map(bill => money(bill.amount)).join(" + ")}
                            = <b>${money(total)}</b>
                        </p>
                    </article>
                `;
            }).join("")
            : "<p>Everyone is settled.</p>"}
    `;

    const report = $("groupReport");
    const cleanup = () => {
        document.body.classList.remove("printing-group-report");
        report.classList.add("hidden");
    };

    report.classList.remove("hidden");
    document.body.classList.add("printing-group-report");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    cleanup();
}

$("groupPdfBtn").addEventListener("click", generateGroupPdf);

$("individualBills").addEventListener("click", e => {

    const id = e.target.dataset.bill;

    if (id) generateBill(id);

});

// INDIVIDUAL BILL

function generateBill(id) {

    const paid = expenses.reduce(
        (sum, e) => sum + (getContributions(e)[id] || 0),
        0
    );

    const share = expenses.reduce(
        (sum, e) => sum + (e.shares[id] || 0),
        0
    );

    const net = settlements.balances[id];

    const transactions = settlements.transfers.filter(
        t => t.from === id || t.to === id
    );

    $("billContent").innerHTML = `

        <div class="bill">

            <h1>🧾 Individual Bill</h1>

            <h2>${escapeHTML(memberName(id))}</h2>

            <p>Splitzy – Expense Statement</p>

            <hr>

            <h3>Summary</h3>

            <p>Total Paid: <b>${money(paid)}</b></p>

            <p>Total Share: <b>${money(share)}</b></p>

            <p>Net Balance: <b>${money(net)}</b></p>

            <hr>

            <h3>Expense Breakdown</h3>

            ${expenses.map(e => `
                <p>
                    ${escapeHTML(e.title)}:

                    <b>${money(e.shares[id] || 0)}</b>

                    ${getContributions(e)[id]
                        ? `(You paid ${money(getContributions(e)[id])})`
                        : ""}
                </p>
            `).join("")}

            <hr>

            <h3>Settlement Transactions</h3>

            ${transactions.length ? transactions.map(t => `
                <p>

                    ${t.from === id
                        ? `Pay ${escapeHTML(memberName(t.to))}`
                        : `Receive from ${escapeHTML(memberName(t.from))}`
                    }

                    for ${escapeHTML(t.title)}:

                    <b>${money(t.amount)}</b>

                </p>
            `).join("") : "<p>No pending transactions.</p>"}

        </div>

    `;

    $("individualBill").classList.remove("hidden");

    $("individualBill").scrollIntoView({
        behavior: "smooth"
    });

}

function printIndividualBill() {
    const cleanup = () => {
        document.body.classList.remove("printing-individual-bill");
    };

    document.body.classList.add("printing-individual-bill");
    window.addEventListener("afterprint", cleanup, { once: true });
    window.print();
    cleanup();
}

$("printBtn").addEventListener("click", printIndividualBill);

$("closeBillBtn").addEventListener("click", () => {
    $("individualBill").classList.add("hidden");
});

// RESET RESULTS

function invalidateResults() {

    settlements = null;

    $("results").classList.add("hidden");
    $("individualBill").classList.add("hidden");

}

// RESET GROUP

function resetGroup() {
    if (!confirm("Delete the entire group and all expenses?")) {
        return;
    }

    members = [];
    expenses = [];
    settlements = null;
    editingMemberId = null;

    clearExpenseDraft();

    saveData();

    renderMembers();
    renderExpenses();
    restoreExpenseDraft();
    invalidateResults();
    showScreen("memberSetupScreen");
}

$("resetBtn").addEventListener("click", resetGroup);
$("setupResetBtn").addEventListener("click", resetGroup);

// INITIALIZE

renderMembers();
renderExpenses();
restoreExpenseDraft();
showScreen("welcomeScreen");