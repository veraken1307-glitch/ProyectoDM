import os
import sys

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from main import app
from app.core.database import Base, engine

# Ensure tables exist
Base.metadata.create_all(bind=engine)

client = TestClient(app)

def test_full_workflow():
    print("Testing registration/login...")
    test_user = "test_feat_user"
    test_email = "feat_user@test.com"
    test_pwd = "Password123"

    # Try login first in case already exists
    res = client.post("/auth/login", json={"username": test_user, "password": test_pwd})
    if res.status_code != 200:
        reg_res = client.post("/auth/register", json={
            "username": test_user,
            "email": test_email,
            "password": test_pwd,
            "age": 25
        })
        print(f"Register status: {reg_res.status_code}, response: {reg_res.json()}")
        res = client.post("/auth/login", json={"username": test_user, "password": test_pwd})

    assert res.status_code == 200, f"Login failed: {res.text}"
    tokens = res.json()
    token = tokens["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    print("Login successful!")

    # 1. Test create note
    print("Testing Note Creation...")
    note_res = client.post("/files/notes", json={
        "title": "Nota Importante de Prueba",
        "content": "# Encabezado 1\nEste es un contenido en **negrita**."
    }, headers=headers)
    assert note_res.status_code == 201, f"Note creation failed: {note_res.text}"
    note = note_res.json()
    note_id = note["id"]
    print(f"Note created with ID: {note_id}")

    # 2. Test Rename
    print("Testing Rename...")
    rename_res = client.patch(f"/files/{note_id}/rename", json={
        "new_name": "Nota Renombrada Épica"
    }, headers=headers)
    assert rename_res.status_code == 200, f"Rename failed: {rename_res.text}"
    renamed = rename_res.json()
    assert renamed["original_name"] == "Nota Renombrada Épica"
    print(f"Renamed successfully to: {renamed['original_name']}")

    # 3. Test Share Link
    print("Testing Share Link (with password)...")
    share_res = client.post(f"/files/{note_id}/share", json={
        "expires_in_hours": 24,
        "password": "secreto_seguro"
    }, headers=headers)
    assert share_res.status_code == 200, f"Share link failed: {share_res.text}"
    share_data = share_res.json()
    token_str = share_data["token"]
    print(f"Share token generated: {token_str}")

    # 4. Test Public Share Info
    print("Testing Public Share Info...")
    pub_info = client.get(f"/public/share/{token_str}")
    assert pub_info.status_code == 200, f"Public info failed: {pub_info.text}"
    info = pub_info.json()
    assert info["file_name"] == "Nota Renombrada Épica"
    assert info["requires_password"] is True
    print("Public Share Info verified!")

    # 5. Test Public Download with wrong password & correct password
    print("Testing Public Download...")
    fail_dl = client.post(f"/public/share/{token_str}/download", json={"password": "wrong"})
    assert fail_dl.status_code == 401, f"Expected 401, got {fail_dl.status_code}"

    ok_dl = client.post(f"/public/share/{token_str}/download", json={"password": "secreto_seguro"})
    assert ok_dl.status_code == 200, f"Expected 200, got {ok_dl.status_code}"
    assert "Encabezado 1" in ok_dl.text
    print("Public download verified!")

    # 6. Test Batch Actions
    print("Testing Batch Actions...")
    batch_quick = client.post("/files/batch", json={
        "file_ids": [note_id],
        "action": "quick_add"
    }, headers=headers)
    assert batch_quick.status_code == 200
    print("Batch quick_add verified!")

    batch_del = client.post("/files/batch", json={
        "file_ids": [note_id],
        "action": "delete"
    }, headers=headers)
    assert batch_del.status_code == 200
    print("Batch delete verified!")

    # 7. Test Activity Logs
    print("Testing Activity Logs...")
    act_res = client.get("/users/me/activity", headers=headers)
    assert act_res.status_code == 200, f"Activity fetch failed: {act_res.text}"
    activities = act_res.json()
    assert len(activities) > 0, "No activities recorded!"
    actions = [a["action"] for a in activities]
    print(f"Recorded activities: {actions}")
    assert "login" in actions or "create_note" in actions or "rename_file" in actions

    print("ALL NEW FEATURES VERIFIED SUCCESSFULLY!")

if __name__ == "__main__":
    test_full_workflow()
