<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Each school is a tenant; every table carries school_id and RLS uses the security-definer helpers (is_member/is_staff/is_manager/is_guardian_of) — keeps schools isolated without recursive policies.
- Per-school roles live in school_members (never on profiles); invites + guardian emails are converted to memberships by the claim_invites() RPC on login — avoids privilege escalation and needs no admin client.
- Quranic text is never typed or generated in code; only surah names/ayah counts are stored — spec requires verified sources with hash checks.
- Recitation grade suggestion lives in src/lib/grading.ts with tests — single source for the rule the teacher can override.

- Qiraat texts are official KFGQPC files hosted as CDN assets, SHA-256 checked in the browser before display (src/lib/qiraat.ts) — riwayat without an official digital text are linked out, never typed.
