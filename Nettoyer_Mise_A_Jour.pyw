#!/usr/bin/env pythonw
"""Interface de nettoyage *manuel* et réversible après extraction ZIP.

Aucune suppression silencieuse : les anciens fichiers reconnus sont sauvegardés
hors du dépôt, puis retirés seulement après sélection et confirmation.
"""
import webbrowser
from pathlib import Path
import tkinter as tk
from tkinter import messagebox, ttk
from tools.cleanup_update import inspect, archive_legacy

ROOT = Path(__file__).resolve().parent


class CleanupApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title('Konstellation-Light — Nettoyage après mise à jour')
        self.geometry('860x425')
        self.minsize(710, 350)
        self.option_add('*Font', ('Segoe UI', 10))
        top = ttk.Frame(self, padding=16)
        top.pack(fill='both', expand=True)
        wormhole_row = ttk.Frame(top)
        wormhole_row.pack(fill='x')
        def open_wormhole(event=None):
            url = "http://127.0.0.1:47653/"
            try:
                opened = webbrowser.open_new_tab(url)
            except (OSError, webbrowser.Error):
                opened = False
            if not opened:
                messagebox.showerror("Wormhole", "Aucun navigateur ne s’est ouvert. Ouvrez cette adresse manuellement.\n" + url, parent=wormhole_row)
            return "break"

        wormhole = ttk.Button(
            wormhole_row, text="Ouvrir Wormhole", cursor="hand2", takefocus=True,
            command=open_wormhole, padding=(6, 3),
        )
        # The bundled kOA symbol works even when the application starts from a shortcut.
        symbol = (
            "iVBORw0KGgoAAAANSUhEUgAAAC4AAAAUCAYAAADyWA/8AAACzElEQVR42s2Vz29UVRTHP+f2DVjeKB"
            "0C2GjKtKhhgfwHEDYQ48YFhEQ3NISZYdoGEkBDAsGEGNKFhQKhM51OgSUrt7pz2YVxJRsSjSLFVI2G"
            "TtB5tDPvfllMUeOP0Jl5JZ7kJu/lvu/7fu55552DJFa7Bo7li9li/mA7mmetVwqFzdli7mK7OkcbIa"
            "c5UHl7Pv8yCUXQ4y9JpNrVtQU+X6p+Jfg0DjSTBPTAaGEvcDBlwcSaggN4gnNg+7KjuUPdQL9x4sR6"
            "J00LK39TLv+85uDz5fIPmF1FVnp9ZGRrp+CNRnQe2BY0NNGJ3nUi6l2Kx4G4SfNKJ/rto0d3CN6XWe"
            "nbavWn5wZ+98aNR8guCt4bLOYPtKO1CxdcjM0C3sV2udMv5joVbpFNg76WMTWQy21arW7bj/N5ZLsF"
            "pXuVysJzB/+yUmkgOwv0u9TqMjc0dqQfbByoB00+7ubndt2I71dmPwHmgOHB0cLbz5wDvmcSyHRT24"
            "mAS5JHJ1cuq0Mnj/T9Z4mMFN4S9i7w2zr1dJXtrsFb7XH2C8Ft4FW/FIz/66A5darX0BSAYLKTvp04"
            "OIBvcgaoI45li/n9/zCJHn0IvIZYNEtNJuGZCPiDavWBwRXAMM1sHRtL/1kiuTeB0wAyJr4vlR7+b8"
            "AB6m7dOLAANtgbL3/0tGcbNg2kgF82LPtrSfmZpKTeRXakkAfNAN6c7ZH3u2iBY9IH96ZnJ5LySizj"
            "APd/XbwJ3AGcPJ+BXV/ZWog3vDSVpFfXGe8/fDhMh2HYsOU0uAziODD8t8c+l/wZC3oifBzB+ocuiq"
            "Lvbt163DH40NjRrG/aTjmFYBlJoTMXyvs05vqQQhmhwYvARiAt/rjvA6ybUQAsAnUgAmqt7mQRRg1U"
            "x4jwqpnZ7xiPBTVJc0HcZBjjHdTyNwxJYLa0IvwrWQ2oGWscJgdkgAwCzNDTY7YYX3gCgF2RFDNsRC"
            "4AAAAASUVORK5CYII="
        )
        try:
            wormhole.mark = tk.PhotoImage(master=wormhole, data=symbol)
        except tk.TclError:
            wormhole.configure(text="kOA · Ouvrir Wormhole")
        else:
            wormhole.configure(image=wormhole.mark, compound="left")
        wormhole.pack(side='left', padx=(0, 12))
        wormhole.bind("<Return>", open_wormhole)
        ttk.Label(wormhole_row, text='Nettoyage sécurisé des anciens fichiers',
                  font=('Segoe UI', 15, 'bold')).pack(side='left')
        ttk.Label(top, text='Dossier du projet : ' + str(ROOT), wraplength=820).pack(anchor='w', pady=(7, 3))
        ttk.Label(top, text='L’outil ne traite que des anciens fichiers connus et identiques au snapshot. '
                  'Les fichiers personnels ou modifiés sont ignorés. Sauvegarde hors dépôt AVANT retrait.',
                  wraplength=800).pack(anchor='w', pady=(0, 14))
        self.listing = ttk.Treeview(top, columns=('path','status'), show='headings', selectmode='extended', height=7)
        self.listing.heading('path', text='Fichier historique')
        self.listing.heading('status', text='État')
        self.listing.column('path', width=470)
        self.listing.column('status', width=310)
        self.listing.pack(fill='both', expand=True)
        self.info = tk.StringVar(value='')
        ttk.Label(top, textvariable=self.info, wraplength=800).pack(anchor='w', pady=(10,5))
        actions = ttk.Frame(top)
        actions.pack(fill='x', pady=5)
        ttk.Button(actions, text='Actualiser / prévisualiser', command=self.refresh).pack(side='left', padx=(0,10))
        self.clean = ttk.Button(actions, text='Sauvegarder puis retirer la sélection', command=self.apply)
        self.clean.pack(side='left')
        ttk.Button(actions, text='Fermer', command=self.destroy).pack(side='right')
        self.refresh()

    def refresh(self):
        self.listing.delete(*self.listing.get_children())
        rows = inspect(ROOT)
        self.allowed = {row['path'] for row in rows if row['eligible']}
        for row in rows:
            self.listing.insert('', 'end', iid=row['path'], values=(row['path'], row['status']))
        self.info.set(f'{len(self.allowed)} ancien(s) fichier(s) retirables. Aucun traitement automatique.')
        self.clean.configure(state='normal' if self.allowed else 'disabled')

    def apply(self):
        selected = list(self.listing.selection())
        if not selected:
            messagebox.showinfo('Sélection', 'Sélectionne les fichiers à retirer.', parent=self)
            return
        if any(path not in self.allowed for path in selected):
            messagebox.showwarning('Fichier protégé', 'Une sélection n’est pas éligible. Actualise la liste.', parent=self)
            return
        if not messagebox.askyesno('Confirmer la migration',
            'Retirer du dossier du projet les fichiers sélectionnés ?\n\n' + '\n'.join(selected)
            + '\n\nUne copie vérifiée sera conservée à côté du dépôt. Aucun autre fichier ne sera touché.',
            parent=self):
            return
        try:
            backup = archive_legacy(ROOT, selected)
        except Exception as ex:
            messagebox.showerror('Migration interrompue', str(ex), parent=self)
            self.refresh()
            return
        self.refresh()
        messagebox.showinfo('Nettoyage terminé',
                            'Fichiers retirés du dépôt. Sauvegarde :\n' + str(backup), parent=self)


if __name__ == '__main__':
    CleanupApp().mainloop()
