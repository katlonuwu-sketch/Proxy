const GROQ_API_URL =
  "https://api.groq.com/openai/v1/chat/completions";

export default async function handler(req, res) {

  /*
   * Разрешаем только POST
   */

  if (req.method !== "POST") {

    return res.status(405).json({
      ok: false,
      error: "Method Not Allowed"
    });

  }


  /*
   * CORS
   */

  res.setHeader(
    "Access-Control-Allow-Origin",
    "*"
  );

  res.setHeader(
    "Access-Control-Allow-Methods",
    "POST, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );


  /*
   * OPTIONS
   */

  if (req.method === "OPTIONS") {

    return res.status(204).end();

  }


  /*
   * GROQ_API_KEY хранится только
   * в переменных окружения Vercel.
   */

  const apiKey =
    process.env.GROQ_API_KEY;


  if (!apiKey) {

    return res.status(500).json({

      ok: false,

      error:
        "GROQ_API_KEY не настроен в Vercel"

    });

  }


  /*
   * Получаем JSON от Cloudflare Worker.
   */

  let body;

  try {

    body =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body;

  } catch (error) {

    return res.status(400).json({

      ok: false,

      error:
        "Некорректный JSON"

    });

  }


  if (
    !body ||
    typeof body !== "object"
  ) {

    return res.status(400).json({

      ok: false,

      error:
        "Пустой запрос"

    });

  }


  /*
   * Создаём запрос к Groq.
   *
   * ВАЖНО:
   * tools не удаляем.
   */

  const groqBody = {

    model:
      body.model ||
      "openai/gpt-oss-120b",

    messages:
      Array.isArray(body.messages)
        ? body.messages
        : [],

    temperature:
      body.temperature ??
      0.7,

    max_tokens:
      body.max_tokens ??
      2048

  };


  /*
   * Передаём tools,
   * если Worker их отправил.
   */

  if (
    Array.isArray(body.tools) &&
    body.tools.length > 0
  ) {

    groqBody.tools =
      body.tools;

  }


  /*
   * Дополнительные параметры.
   *
   * Если Worker в будущем будет
   * использовать их, прокси
   * тоже сможет их передавать.
   */

  if (
    body.tool_choice !== undefined
  ) {

    groqBody.tool_choice =
      body.tool_choice;

  }


  if (
    body.top_p !== undefined
  ) {

    groqBody.top_p =
      body.top_p;

  }


  if (
    body.stop !== undefined
  ) {

    groqBody.stop =
      body.stop;

  }


  try {

    /*
     * Запрос к Groq
     */

    const groqResponse =
      await fetch(
        GROQ_API_URL,
        {

          method:
            "POST",

          headers: {

            "Content-Type":
              "application/json",

            "Authorization":
              "Bearer " +
              apiKey

          },

          body:
            JSON.stringify(
              groqBody
            )

        }
      );


    /*
     * Получаем оригинальный
     * ответ Groq.
     */

    const responseText =
      await groqResponse.text();


    /*
     * Если Groq вернул ошибку —
     * передаём её обратно Worker.
     */

    if (
      !groqResponse.ok
    ) {

      return res
        .status(
          groqResponse.status
        )
        .send(
          responseText
        );

    }


    /*
     * Возвращаем ответ Groq
     * практически без изменений.
     *
     * Это важно для browser_search,
     * чтобы Worker получил
     * executed_tools и другие поля.
     */

    res.setHeader(
      "Content-Type",
      "application/json"
    );

    return res
      .status(200)
      .send(
        responseText
      );

  } catch (error) {

    return res.status(502).json({

      ok: false,

      error:
        "Ошибка соединения с Groq",

      details:
        error?.message ||
        String(error)

    });

  }

}
