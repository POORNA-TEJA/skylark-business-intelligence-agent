import { useEffect, useState } from "react";
import mondaySdk from "monday-sdk-js";
import "./App.css";

const monday = mondaySdk();

const DEALS_BOARD_ID = 5030968844;
const WORK_ORDERS_BOARD_ID = 5030968995;

function App() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [deals, setDeals] = useState([]);
  const [workOrders, setWorkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState("");

  useEffect(() => {
    initializeMonday();
  }, []);

  async function initializeMonday() {
    try {
      setLoading(true);
      setConnectionError("");

      const context = await monday.get("context");

      console.log("Monday context:", context);

      if (!context?.data) {
        throw new Error("Monday context was not available.");
      }

      await loadData();
    } catch (error) {
      console.error("Monday initialization error:", error);

      setConnectionError(
        "The app could not connect to Monday.com. Please make sure this view is opened from Monday.com and that the app has permission to read board data."
      );

      setLoading(false);
    }
  }

  async function loadData() {
    try {
      const dealsQuery = `
        query {
          boards(ids: [${DEALS_BOARD_ID}]) {
            id
            name
            items_page(limit: 500) {
              items {
                id
                name
                column_values {
                  id
                  text
                  value
                  type
                }
              }
            }
          }
        }
      `;

      const workOrdersQuery = `
        query {
          boards(ids: [${WORK_ORDERS_BOARD_ID}]) {
            id
            name
            items_page(limit: 500) {
              items {
                id
                name
                column_values {
                  id
                  text
                  value
                  type
                }
              }
            }
          }
        }
      `;

      const dealsResponse = await monday.api(dealsQuery);
      const workOrdersResponse = await monday.api(workOrdersQuery);

      console.log("Deals response:", dealsResponse);
      console.log("Work orders response:", workOrdersResponse);

      if (dealsResponse.errors?.length) {
        throw new Error(dealsResponse.errors[0].message);
      }

      if (workOrdersResponse.errors?.length) {
        throw new Error(workOrdersResponse.errors[0].message);
      }

      const dealsData =
        dealsResponse.data?.boards?.[0]?.items_page?.items || [];

      const workOrdersData =
        workOrdersResponse.data?.boards?.[0]?.items_page?.items || [];

      setDeals(dealsData);
      setWorkOrders(workOrdersData);

      if (!dealsData.length && !workOrdersData.length) {
        setConnectionError(
          "Connected to Monday.com, but no board records were returned. Check the selected board IDs and app permissions."
        );
      }
    } catch (error) {
      console.error("Data loading error:", error);

      setConnectionError(
        error.message ||
          "Unable to load data from Monday.com."
      );
    } finally {
      setLoading(false);
    }
  }

  function getColumnText(item, names) {
    const possibleNames = names.map((name) =>
      name.toLowerCase().replace(/\s+/g, "_")
    );

    const column = item.column_values?.find((col) => {
      const id = String(col.id || "").toLowerCase();

      return possibleNames.includes(id);
    });

    return column?.text || "";
  }

  function normalize(value) {
    return String(value || "")
      .trim()
      .toLowerCase();
  }

  function getMetrics() {
    const openDeals = deals.filter((deal) => {
      const status = normalize(
        getColumnText(deal, [
          "deal_status",
          "deal status",
          "status"
        ])
      );

      return !["won", "lost", "closed", "cancelled"].includes(status);
    });

    const completedOrders = workOrders.filter((order) => {
      const status = normalize(
        getColumnText(order, [
          "execution_status",
          "execution status",
          "status"
        ])
      );

      return ["completed", "complete", "closed"].includes(status);
    });

    const energyDeals = deals.filter((deal) => {
      const sector = getColumnText(deal, [
        "sector",
        "sector_service",
        "sector/service"
      ]);

      return normalize(sector).includes("energy");
    });

    return {
      totalDeals: deals.length,
      openDeals: openDeals.length,
      totalWorkOrders: workOrders.length,
      completedOrders: completedOrders.length,
      energyDeals: energyDeals.length
    };
  }

  function answerQuestion() {
    const q = normalize(question);

    if (!q) {
      setAnswer("Please enter a business question.");
      return;
    }

    if (loading) {
      setAnswer("I'm still loading the latest Monday.com data.");
      return;
    }

    if (connectionError) {
      setAnswer(connectionError);
      return;
    }

    const metrics = getMetrics();

    if (q.includes("energy")) {
      setAnswer(
        `I found ${metrics.energyDeals} deal(s) associated with the Energy sector. ` +
        `This result is based on the live Deals board data retrieved from Monday.com.`
      );
      return;
    }

    if (
      q.includes("pipeline") ||
      q.includes("deal") ||
      q.includes("sales")
    ) {
      setAnswer(
        `The Deals board currently contains ${metrics.totalDeals} deals. ` +
        `${metrics.openDeals} are currently considered open based on their status. ` +
        `The figures are retrieved dynamically from Monday.com.`
      );
      return;
    }

    if (
      q.includes("work order") ||
      q.includes("workorder") ||
      q.includes("operation") ||
      q.includes("execution")
    ) {
      setAnswer(
        `There are ${metrics.totalWorkOrders} work orders in the Work Orders board. ` +
        `${metrics.completedOrders} are marked as completed.`
      );
      return;
    }

    if (
      q.includes("how many") ||
      q.includes("overview") ||
      q.includes("summary")
    ) {
      setAnswer(
        `Business overview: ${metrics.totalDeals} total deals, ` +
        `${metrics.openDeals} open deals, ${metrics.totalWorkOrders} work orders, ` +
        `and ${metrics.completedOrders} completed work orders.`
      );
      return;
    }

    setAnswer(
      `I can analyze ${metrics.totalDeals} deals and ${metrics.totalWorkOrders} work orders. ` +
      `Try asking about pipeline, energy, deals, work orders, or operations.`
    );
  }

  const metrics = getMetrics();

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Skylark Business Intelligence Agent</h1>
          <p>Business insights from Monday.com</p>
        </div>

        <div className={`status ${connectionError ? "error" : ""}`}>
          <span></span>
          {loading
            ? "Connecting..."
            : connectionError
            ? "Connection Issue"
            : "Monday Connected"}
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <h2>What would you like to know?</h2>

          <p>
            Ask questions about pipeline, revenue, sectors, deals,
            work orders and operational performance.
          </p>

          <div className="question-box">
            <textarea
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Example: How's our pipeline looking for the energy sector?"
            />

            <button onClick={answerQuestion}>
              Ask
            </button>
          </div>
        </section>

        <section className="suggestions">
          <h3>Try asking</h3>

          <div className="cards">
            <button
              onClick={() =>
                setQuestion("How is our pipeline looking?")
              }
            >
              Pipeline health
            </button>

            <button
              onClick={() =>
                setQuestion("What is our energy sector pipeline?")
              }
            >
              Energy pipeline
            </button>

            <button
              onClick={() =>
                setQuestion("How many work orders are completed?")
              }
            >
              Work order status
            </button>

            <button
              onClick={() =>
                setQuestion("Give me a business overview")
              }
            >
              Business overview
            </button>
          </div>
        </section>

        {answer && (
          <section className="answer">
            <div className="answer-header">
              <h3>Business Insight</h3>
              <span>Live Monday Data</span>
            </div>

            <p>{answer}</p>
          </section>
        )}

        <section className="metrics">
          <div className="metric">
            <span>Total Deals</span>
            <strong>{loading ? "..." : metrics.totalDeals}</strong>
            <small>From Monday.com</small>
          </div>

          <div className="metric">
            <span>Open Deals</span>
            <strong>{loading ? "..." : metrics.openDeals}</strong>
            <small>Current pipeline</small>
          </div>

          <div className="metric">
            <span>Work Orders</span>
            <strong>{loading ? "..." : metrics.totalWorkOrders}</strong>
            <small>From Monday.com</small>
          </div>

          <div className="metric">
            <span>Completed</span>
            <strong>{loading ? "..." : metrics.completedOrders}</strong>
            <small>Execution status</small>
          </div>
        </section>

        {connectionError && (
          <section className="answer">
            <div className="answer-header">
              <h3>Data Connection Issue</h3>
              <span>Action required</span>
            </div>

            <p>{connectionError}</p>

            <button onClick={initializeMonday}>
              Retry Connection
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;