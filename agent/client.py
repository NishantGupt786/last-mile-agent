import asyncio
import json
import logging
import warnings
from typing import AsyncGenerator

import nest_asyncio
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.text import Text
from rich.markdown import Markdown  # <-- IMPORT THE MARKDOWN CLASS

from graph import AgentState, build_agent_graph
from mcp_config import mcp_config
from langchain_core.messages import (AIMessage, HumanMessage,
                                     ToolMessage)
from langchain_mcp_adapters.client import load_mcp_tools
from langchain_mcp_adapters.sessions import create_session
from langgraph.graph import StateGraph

# --- Configuration ---
console = Console()
logging.getLogger('langchain_google_genai').setLevel(logging.ERROR)
warnings.filterwarnings("ignore", message=".*not supported.*")


# --- MCP Resource Helpers ---
async def list_resources(session):
    try:
        result = await session.list_resources()
        return result.resources if hasattr(result, 'resources') else []
    except Exception as e:
        console.print(f"[red][ERROR][/red] Failed to list resources: {e}")
        return []


async def read_resource(session, resource_uri: str):
    try:
        result = await session.read_resource(resource_uri)
        if result and hasattr(result, 'contents'):
            return "\n".join([c.text for c in result.contents if hasattr(c, 'text')])
        return "No text content found"
    except Exception as e:
        return f"[red]Error reading resource:[/red] {e}"


async def handle_resource_commands(user_input: str, session):
    if user_input.lower() == "resources":
        resources = await list_resources(session)
        if resources:
            table = Table(title="Available MCP Resources", show_lines=True)
            table.add_column("URI", style="cyan")
            table.add_column("Name", style="green")
            table.add_column("Type")
            for r in resources:
                table.add_row(r.uri, r.name, r.mimeType)
            console.print(table)
        else:
            console.print("[yellow]No resources available.[/yellow]")
        return True
    elif user_input.lower().startswith("read "):
        resource_uri = user_input[5:].strip()
        console.print(Panel(f"[bold]Reading Resource:[/bold] {resource_uri}", style="cyan"))
        content = await read_resource(session, resource_uri)
        console.print(Markdown(content)) # Render resource content as markdown too
        return True
    return False


# --- Main Application Logic ---
async def main():
    server_name = "lastMile"
    server_config = mcp_config["mcpServers"][server_name]
    console.print(Panel(f"[bold]Connecting to {server_name} MCP server[/bold]", style="green"))

    async with create_session(server_config) as session:
        console.print(f"[green]Connected to {server_name} MCP server[/green]")

        tools = await load_mcp_tools(session)
        graph = build_agent_graph(tools=tools, session=session)
        thread_id_counter = 0

        console.print(f"\n[bold blue]Loaded {len(tools)} tools.[/bold blue]")
        console.print("\n[bold]Special commands:[/bold]\n- resources, read <uri>, quit/exit\n" + "-"*60)

        while True:
            user_input = console.input("\n[bold yellow]USER:[/bold yellow] ")
            if user_input.lower() in ["quit", "exit"]:
                break

            if await handle_resource_commands(user_input, session):
                continue

            thread_id_counter += 1
            graph_config = {"configurable": {"thread_id": str(thread_id_counter)}}

            console.print(Panel(f"[bold]LAST MILE AGENT RESPONSE[/bold]", style="cyan", border_style="cyan"))
            
            messages = [HumanMessage(content=user_input)]
            
            async for chunk in graph.astream({"messages": messages}, config=graph_config):
                if "Synapse" in chunk:
                    agent_message = chunk["Synapse"]["messages"][-1]
                    if agent_message.content:
                        # --- FIX: RENDER AGENT CONTENT AS MARKDOWN ---
                        console.print(Markdown(agent_message.content))
                    if agent_message.tool_calls:
                        if agent_message.content:
                            console.print()
                        console.print(Panel("[bold magenta]TOOL CALL[/bold magenta]", expand=False, border_style="magenta"))
                        for tool_call in agent_message.tool_calls:
                            args_str = json.dumps(tool_call.get("args", {}), indent=2)
                            console.print(Text(f"Tool: {tool_call['name']}\nArgs:\n{args_str}", "magenta"))
                        console.print("\n", end="")

                elif "tools" in chunk:
                    tool_message = chunk["tools"]["messages"][-1]
                    console.print(Panel(f"[bold blue]TOOL RESULT: {tool_message.name}[/bold blue]", expand=False, border_style="blue"))
                    try:
                        result_json = json.loads(tool_message.content)
                        console.print(json.dumps(result_json, indent=2))
                    except (json.JSONDecodeError, TypeError):
                        console.print(tool_message.content)
                    console.print("\n", end="")

            console.print("\n" + "-"*60)


if __name__ == "__main__":
    nest_asyncio.apply()
    asyncio.run(main())
