import os
from pathlib import Path

import mysql.connector
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))


def get_connection() -> mysql.connector.MySQLConnection:
    config = {
        "host": os.getenv("MYSQLHOST") or os.getenv("DB_HOST"),
        "user": os.getenv("MYSQLUSER") or os.getenv("DB_USER"),
        "password": os.getenv("MYSQLPASSWORD") or os.getenv("DB_PASSWORD"),
        "database": os.getenv("MYSQLDATABASE") or os.getenv("DB_NAME"),
        "port": int(os.getenv("MYSQLPORT") or os.getenv("DB_PORT") or 3306),
    }

    missing = [name for name, value in config.items() if not value]
    if missing:
        raise RuntimeError(
            "Missing database configuration: "
            + ", ".join(missing)
            + ". Set these values in Backend/.env or Railway Variables."
        )

    return mysql.connector.connect(**config)