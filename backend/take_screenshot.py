import asyncio
import json
import os
import subprocess
import time
import urllib.request
import websockets

SCREENSHOT_PATH = "/Users/samarthgurlhosur/.gemini/antigravity/brain/0a220a7d-a23b-4869-91c4-cf3c8d901c5d/regenerated_exhibit_screenshot.png"
CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

async def capture():
    # 1. Start Chrome with remote debugging
    proc = subprocess.Popen([
        CHROME_BIN,
        "--headless=new",
        "--remote-debugging-port=9222",
        "--user-data-dir=/tmp/chrome_screenshot_profile",
        "--window-size=1440,900",
        "--no-first-run",
        "--no-default-browser-check",
    ])
    
    try:
        # Wait for CDP to be ready
        ws_url = None
        for _ in range(20):
            try:
                with urllib.request.urlopen("http://127.0.0.1:9222/json/version", timeout=1) as resp:
                    data = json.loads(resp.read().decode())
                    ws_url = data.get("webSocketDebuggerUrl")
                    if ws_url:
                        break
            except Exception:
                await asyncio.sleep(0.5)

        if not ws_url:
            raise RuntimeError("Could not connect to Chrome CDP")

        print("Connected to CDP:", ws_url)

        async with websockets.connect(ws_url, max_size=25*1024*1024) as ws:
            msg_id = 1
            async def send_cmd(method, params=None):
                nonlocal msg_id
                cmd = {"id": msg_id, "method": method, "params": params or {}}
                msg_id += 1
                await ws.send(json.dumps(cmd))
                while True:
                    resp = json.loads(await ws.recv())
                    if resp.get("id") == cmd["id"]:
                        return resp.get("result", {})

            # Create target page
            target = await send_cmd("Target.createTarget", {"url": "http://127.0.0.1:5173/"})
            target_id = target.get("targetId")
            
            # Attach to target
            attached = await send_cmd("Target.attachToTarget", {"targetId": target_id, "flatten": True})
            session_id = attached.get("sessionId")
            print("Attached to target session:", session_id)

            async def send_target_cmd(method, params=None):
                nonlocal msg_id
                cmd = {"id": msg_id, "sessionId": session_id, "method": method, "params": params or {}}
                msg_id += 1
                await ws.send(json.dumps(cmd))
                while True:
                    resp = json.loads(await ws.recv())
                    if resp.get("id") == cmd["id"]:
                        return resp.get("result", {})

            await send_target_cmd("Page.enable")
            await send_target_cmd("Runtime.enable")
            await send_target_cmd("DOM.enable")

            # Navigate to frontend
            print("Navigating to http://127.0.0.1:5173/ ...")
            await send_target_cmd("Page.navigate", {"url": "http://127.0.0.1:5173/"})
            await asyncio.sleep(3)

            # Switch gameStore to evidence_briefing for case_trophy
            setup_script = """
            (async () => {
                if (window.__gameStore) {
                    await window.__gameStore.getState().loadCases();
                    window.__gameStore.getState().setSelectedCase('case_trophy');
                    window.__gameStore.getState().setScreen('evidence_briefing');
                    const updated = window.__gameStore.getState();
                    return { success: true, activeCase: updated.activeCase?.id, screen: updated.currentScreen };
                }
                return { success: false, reason: "no __gameStore" };
            })()
            """
            eval_res = await send_target_cmd("Runtime.evaluate", {
                "expression": setup_script,
                "awaitPromise": True,
                "returnByValue": True
            })
            print("Setup result:", eval_res)

            # Wait for evidence briefing UI and video to load
            await asyncio.sleep(4)

            # Click video card to open the Evidence Player Modal
            click_script = """
            (() => {
                const video = document.querySelector('video');
                if (video) {
                    const clickable = video.closest('.group') || video.parentElement;
                    clickable.click();
                    return "clicked video card";
                }
                return "no video element found";
            })()
            """
            await send_target_cmd("Runtime.evaluate", {
                "expression": click_script,
                "returnByValue": True
            })
            await asyncio.sleep(2)

            # Capture screenshot
            print("Capturing screenshot...")
            shot_res = await send_target_cmd("Page.captureScreenshot", {"format": "png"})
            import base64
            img_data = base64.b64decode(shot_res["data"])
            os.makedirs(os.path.dirname(SCREENSHOT_PATH), exist_ok=True)
            with open(SCREENSHOT_PATH, "wb") as f:
                f.write(img_data)
            print(f"Screenshot successfully saved to {SCREENSHOT_PATH} ({len(img_data)} bytes)")

    finally:
        proc.terminate()
        proc.wait()

if __name__ == "__main__":
    asyncio.run(capture())
